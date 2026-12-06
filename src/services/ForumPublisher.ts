import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelFlags,
  ChannelType,
  EmbedBuilder,
  type AnyThreadChannel,
  type Client,
  type ForumChannel,
  type GuildForumTag,
  type User,
} from 'discord.js';
import { UserFacingError } from '../core/errors.js';
import type { PostRepository } from '../repositories/PostRepository.js';
import type { Movie } from '../types/movie.js';
import { normalizeForCompare, truncate } from '../utils/text.js';
import type { TemplateRenderer } from './TemplateRenderer.js';

export const IMDB_YELLOW = 0xf5c518;

/** Creates the movie threads in the forum and the announcements in the movie chat. */
export class ForumPublisher {
  static readonly MAX_TAGS = 5;
  static readonly FALLBACK_TAG = 'filme';

  constructor(
    private readonly client: Client,
    private readonly posts: PostRepository,
    private readonly renderer: TemplateRenderer,
  ) {}

  /** Fetches the configured forum channel, with a clear message if it is missing. */
  async getForum(channelId: string | undefined): Promise<ForumChannel> {
    const channel = channelId ? await this.client.channels.fetch(channelId).catch(() => null) : null;
    if (channel?.type !== ChannelType.GuildForum) {
      throw new UserFacingError('O fórum de filmes não foi encontrado. Um administrador precisa usar `/setup`.');
    }
    return channel;
  }

  /** Returns the movie's existing thread, if it still exists on Discord. */
  async findExisting(forum: ForumChannel, movie: Movie): Promise<AnyThreadChannel | null> {
    const record = await this.posts.find(forum.guildId, movie.key);
    if (!record) return null;
    const thread = await forum.threads.fetch(record.threadId).catch(() => null);
    if (!thread) await this.posts.remove(forum.guildId, movie.key); // deleted manually
    return thread;
  }

  /** Creates the movie thread in the forum using the template. */
  async publish(forum: ForumChannel, movie: Movie, author: User): Promise<AnyThreadChannel> {
    const { name, content } = await this.renderer.buildPost(movie);

    const thread = await forum.threads.create({
      name,
      appliedTags: ForumPublisher.chooseTags(forum, movie.genreList),
      message: { content, embeds: [ForumPublisher.posterEmbed(movie)], allowedMentions: { parse: [] } },
      reason: `Filme ${movie.key} publicado por ${author.tag}`,
    });

    await this.posts.save(forum.guildId, movie.key, {
      threadId: thread.id,
      title: movie.title,
      year: movie.year,
      createdBy: author.id,
      createdAt: new Date().toISOString(),
    });
    return thread;
  }

  /** Announces the new thread in the movie chat. */
  async announce(channelId: string, movie: Movie, thread: AnyThreadChannel, author: User): Promise<void> {
    const channel = await this.client.channels.fetch(channelId);
    if (!channel?.isSendable()) throw new Error('O chat de filmes não aceita mensagens do bot.');

    const embed = new EmbedBuilder()
      .setColor(IMDB_YELLOW)
      .setAuthor({ name: 'Novo filme no fórum' })
      .setTitle(`🎬 ${ForumPublisher.displayTitle(movie)}`)
      .setURL(thread.url)
      .setFooter({ text: `Publicado por ${author.displayName}`, iconURL: author.displayAvatarURL() });
    if (movie.plot) embed.setDescription(truncate(movie.plot, 300));
    if (movie.poster) embed.setThumbnail(movie.poster);

    const fields: [string, string | null][] = [
      ['Gênero', movie.genres || null],
      ['Direção', movie.director],
      ['IMDb', movie.imdbRating ? `⭐ ${movie.imdbRating}/10` : null],
    ];
    for (const [name, value] of fields) if (value) embed.addFields({ name, value, inline: true });

    const button = new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(thread.url).setLabel('Abrir tópico').setEmoji('💬');
    await channel.send({ embeds: [embed], components: [new ActionRowBuilder<ButtonBuilder>().addComponents(button)] });
  }

  /** Forum tags whose name matches a genre (ignoring accents and case). */
  static pickTags(availableTags: readonly Pick<GuildForumTag, 'id' | 'name'>[], genres: readonly string[]): string[] {
    const wanted = new Set(genres.map(normalizeForCompare));
    return availableTags
      .filter((t) => wanted.has(normalizeForCompare(t.name)))
      .slice(0, ForumPublisher.MAX_TAGS)
      .map((t) => t.id);
  }

  static displayTitle(movie: Pick<Movie, 'title' | 'year'>): string {
    return movie.year ? `${movie.title} (${movie.year})` : movie.title;
  }

  static posterEmbed(movie: Movie): EmbedBuilder {
    const embed = new EmbedBuilder()
      .setColor(IMDB_YELLOW)
      .setTitle(ForumPublisher.displayTitle(movie))
      .setFooter({ text: movie.imdbId ? 'Dados do IMDb' : 'Dados do TMDB' });
    const url = movie.imdbUrl ?? movie.tmdbUrl;
    if (url) embed.setURL(url);
    if (movie.poster) embed.setImage(movie.poster);
    return embed;
  }

  /** Genre tags; if the forum requires a tag and none matches, uses "Filme" or the first one. */
  private static chooseTags(forum: ForumChannel, genres: readonly string[]): string[] {
    const tags = ForumPublisher.pickTags(forum.availableTags, genres);
    if (tags.length || !forum.flags.has(ChannelFlags.RequireTag)) return tags;
    const fallback =
      forum.availableTags.find((t) => normalizeForCompare(t.name) === ForumPublisher.FALLBACK_TAG) ?? forum.availableTags[0];
    return fallback ? [fallback.id] : [];
  }
}
