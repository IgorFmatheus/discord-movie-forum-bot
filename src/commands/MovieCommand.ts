import {
  MessageFlags,
  PermissionFlagsBits,
  type ChatInputCommandInteraction,
  type MessageComponentInteraction,
} from 'discord.js';
import type { CustomId } from '../core/CustomId.js';
import type { GuildSettingsRepository } from '../repositories/GuildSettingsRepository.js';
import { AccessPolicy } from '../services/AccessPolicy.js';
import { ForumPublisher } from '../services/ForumPublisher.js';
import { LogLevel, type GuildLogger } from '../services/GuildLogger.js';
import type { MovieService } from '../services/MovieService.js';
import type { Session, SessionManager } from '../services/SessionManager.js';
import type { MovieSearchState } from '../types/session.js';
import { UI } from '../ui/components.js';
import { MovieSearchView, SearchAction } from '../ui/MovieSearchView.js';
import { movieCommandDefinition } from './definitions.js';
import { SlashCommand } from './SlashCommand.js';

type SearchSession = Session<MovieSearchState>;
type ComponentInteraction = MessageComponentInteraction<'cached'>;
type AnyInteraction = ChatInputCommandInteraction<'cached'> | ComponentInteraction;

export interface MovieCommandDeps {
  movies: MovieService;
  settings: GuildSettingsRepository;
  publisher: ForumPublisher;
  logger: GuildLogger;
  sessions: SessionManager<MovieSearchState>;
}

/**
 * /movie title:<text> [year]
 * Search → list with posters and a "pick" button → preview → publish to the forum.
 */
export class MovieCommand extends SlashCommand {
  readonly definition = movieCommandDefinition;
  override readonly componentPrefix = 'movie';
  private readonly view = new MovieSearchView(this.componentPrefix);

  constructor(private readonly deps: MovieCommandDeps) {
    super();
  }

  /** Moderators may publish again a movie that already has a thread. */
  private static canForce(interaction: AnyInteraction): boolean {
    return interaction.memberPermissions.has(PermissionFlagsBits.ManageThreads);
  }

  async execute(interaction: ChatInputCommandInteraction<'cached'>): Promise<unknown> {
    const settings = await this.deps.settings.get(interaction.guildId);
    if (!AccessPolicy.canUseBot(settings, interaction.member)) {
      return interaction.reply({
        content: `Você precisa do cargo <@&${settings.allowedRoleId}> para usar este comando.`,
        flags: MessageFlags.Ephemeral,
        allowedMentions: { parse: [] },
      });
    }
    if (!settings.forumChannelId) {
      return interaction.reply({
        content: 'O fórum de filmes ainda não foi definido. Um administrador precisa usar `/setup`.',
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const query = interaction.options.getString('title', true).trim();
    const year = interaction.options.getInteger('year') ?? undefined;

    const results = await this.deps.movies.search(query, { year });
    if (results.length === 0) {
      const hint = this.deps.movies.supportsLocalizedSearch ? '' : ' Use o título em inglês.';
      return interaction.editReply(
        `Nenhum filme encontrado para **${query}**${year ? ` (${year})` : ''}.${hint} Tente outro título ou sem o ano.`,
      );
    }

    const session = this.deps.sessions.create({
      userId: interaction.user.id,
      guildId: interaction.guildId,
      query,
      results,
      page: 0,
    });
    if (results.length === 1) return this.showPreview(interaction, session, 0);
    return interaction.editReply(this.view.results(session));
  }

  override async handleComponent(interaction: ComponentInteraction, id: CustomId): Promise<unknown> {
    const session = this.deps.sessions.get(id.arg(0));
    if (!session) return interaction.update(UI.textMessage('⌛ Esta busca expirou. Use `/movie` novamente.'));

    switch (id.action as SearchAction) {
      case SearchAction.page: {
        const last = MovieSearchView.pageCount(session) - 1;
        session.page = Math.min(Math.max(Number(id.arg(1)) || 0, 0), last);
        return interaction.update(this.view.results(session));
      }
      case SearchAction.back:
        return interaction.update(this.view.results(session));
      case SearchAction.cancel:
        this.deps.sessions.delete(session.id);
        return interaction.update(UI.textMessage('Busca cancelada.'));
      case SearchAction.pick:
        await interaction.deferUpdate();
        return this.showPreview(interaction, session, Number(id.arg(1)));
      case SearchAction.publish:
      case SearchAction.force:
        await interaction.deferUpdate();
        return this.publish(interaction, session, id.action === SearchAction.force);
    }
  }

  private async showPreview(interaction: AnyInteraction, session: SearchSession, index: number): Promise<unknown> {
    const result = session.results[index];
    const movie = result ? await this.deps.movies.getDetails(result) : null;
    if (!movie) return interaction.editReply(UI.textMessage('Não consegui carregar os detalhes deste filme. Tente outro.'));
    session.movie = movie;

    const { forumChannelId } = await this.deps.settings.get(session.guildId);
    const forum = await this.deps.publisher.getForum(forumChannelId);
    const existing = await this.deps.publisher.findExisting(forum, movie);
    return interaction.editReply(
      this.view.preview(session, movie, { existingUrl: existing?.url, canForce: MovieCommand.canForce(interaction) }),
    );
  }

  private async publish(interaction: ComponentInteraction, session: SearchSession, force: boolean): Promise<unknown> {
    const { movie } = session;
    if (!movie) return interaction.editReply(UI.textMessage('Escolha um filme primeiro.'));

    const settings = await this.deps.settings.get(session.guildId);
    const forum = await this.deps.publisher.getForum(settings.forumChannelId);
    const canForce = MovieCommand.canForce(interaction);

    const existing = await this.deps.publisher.findExisting(forum, movie);
    if (existing && !(force && canForce)) {
      return interaction.editReply(this.view.preview(session, movie, { existingUrl: existing.url, canForce }));
    }

    const author = interaction.user;
    const thread = await this.deps.publisher.publish(forum, movie, author);
    this.deps.sessions.delete(session.id);

    // The announcement is optional: a failure here does not undo the post
    const warnings: string[] = [];
    if (settings.movieChannelId) {
      try {
        await this.deps.publisher.announce(settings.movieChannelId, movie, thread, author);
      } catch (err) {
        warnings.push('Não consegui anunciar no chat de filmes. Verifique as permissões com `/setup`.');
        await this.deps.logger.log(session.guildId, {
          title: 'Falha ao anunciar no chat de filmes',
          description: `${thread.url}\n\`${(err as Error).message}\``,
          level: LogLevel.error,
        });
      }
    }

    await this.deps.logger.log(session.guildId, {
      title: `${existing ? 'Filme publicado novamente' : 'Filme publicado'}: ${ForumPublisher.displayTitle(movie)}`,
      description: [
        `**Por:** <@${author.id}>`,
        `**Tópico:** ${thread.url}`,
        movie.imdbUrl ? `**IMDb:** ${movie.imdbUrl}` : null,
        `**Busca:** \`${session.query}\``,
      ]
        .filter(Boolean)
        .join('\n'),
      level: existing ? LogLevel.warn : LogLevel.success,
      user: author,
      thumbnail: movie.poster,
    });

    return interaction.editReply(this.view.published(movie, thread.url, warnings));
  }
}
