import { InteractionContextType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { announceMovie, createMoviePost, findExistingThread, getForumChannel } from '../services/forum.js';
import { LogLevel } from '../services/logger.js';
import { pageCount, previewView, publishedView, resultsView, textView } from '../ui/views.js';

export const componentPrefix = 'filme';

export const data = new SlashCommandBuilder()
  .setName('filme')
  .setDescription('Pesquisa um filme no IMDb e cria o post no fórum de filmes')
  .setContexts(InteractionContextType.Guild)
  .addStringOption((o) =>
    o.setName('titulo').setDescription('Título do filme (ex.: O Exorcista)').setRequired(true).setMaxLength(100),
  )
  .addIntegerOption((o) =>
    o.setName('ano').setDescription('Ano de lançamento, para refinar a busca').setMinValue(1880).setMaxValue(2100),
  );

/** Moderadores podem publicar de novo um filme que já tem tópico. */
const canForce = (interaction) => interaction.memberPermissions?.has(PermissionFlagsBits.ManageThreads) ?? false;

export async function execute(interaction, ctx) {
  const config = await ctx.guildConfig.get(interaction.guildId);
  if (!config.forumChannelId) {
    return interaction.reply({
      content: '⚙️ O fórum de filmes ainda não foi definido. Um administrador precisa usar `/configurar`.',
      flags: MessageFlags.Ephemeral,
    });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const query = interaction.options.getString('titulo', true).trim();
  const year = interaction.options.getInteger('ano') ?? undefined;

  const results = await ctx.movies.search(query, { year });
  if (results.length === 0) {
    const hint = ctx.movies.searchSource === 'omdb' ? ' Use o título em inglês.' : '';
    return interaction.editReply(
      `Nenhum filme encontrado para **${query}**${year ? ` (${year})` : ''}.${hint} Tente outro título ou sem o ano.`,
    );
  }

  const session = ctx.sessions.create({ userId: interaction.user.id, guildId: interaction.guildId, query, results, page: 0 });
  if (results.length === 1) return showPreview(interaction, ctx, session, 0);
  return interaction.editReply(resultsView(session));
}

export async function handleComponent(interaction, ctx) {
  const [, action, sessionId, arg] = interaction.customId.split(':');
  const session = ctx.sessions.get(sessionId);
  if (!session) {
    return interaction.update({ ...textView('⌛ Esta busca expirou. Use `/filme` novamente.') });
  }

  switch (action) {
    case 'page':
      session.page = Math.min(Math.max(Number(arg), 0), pageCount(session) - 1);
      return interaction.update(resultsView(session));
    case 'back':
      return interaction.update(resultsView(session));
    case 'cancel':
      ctx.sessions.delete(sessionId);
      return interaction.update(textView('Busca cancelada.'));
    case 'pick':
      await interaction.deferUpdate();
      return showPreview(interaction, ctx, session, Number(arg));
    case 'publish':
    case 'force':
      await interaction.deferUpdate();
      return publish(interaction, ctx, session, action === 'force');
  }
}

async function showPreview(interaction, ctx, session, index) {
  const result = session.results[index];
  const movie = result && (await ctx.movies.getDetails(result));
  if (!movie) return interaction.editReply(textView('Não consegui carregar os detalhes deste filme. Tente outro.'));
  session.movie = movie;

  const { forumChannelId } = await ctx.guildConfig.get(session.guildId);
  const forum = await getForumChannel(interaction.client, forumChannelId);
  const existing = await findExistingThread(forum, ctx.posts, movie.key);
  return interaction.editReply(previewView(session, movie, { existing, canForce: canForce(interaction) }));
}

async function publish(interaction, ctx, session, force) {
  const { movie } = session;
  const config = await ctx.guildConfig.get(session.guildId);
  const forum = await getForumChannel(interaction.client, config.forumChannelId);

  const existing = await findExistingThread(forum, ctx.posts, movie.key);
  if (existing && !(force && canForce(interaction))) {
    return interaction.editReply(previewView(session, movie, { existing, canForce: canForce(interaction) }));
  }

  const author = interaction.user;
  const thread = await createMoviePost({ forum, posts: ctx.posts, movie, author });
  ctx.sessions.delete(session.id);

  // Anúncio no chat de filmes (opcional): uma falha aqui não desfaz o post
  const warnings = [];
  if (config.movieChannelId) {
    try {
      const channel = await interaction.client.channels.fetch(config.movieChannelId);
      await announceMovie(channel, { movie, thread, author });
    } catch (err) {
      warnings.push('Não consegui anunciar no chat de filmes. Verifique as permissões com `/configurar`.');
      await ctx.logger.log(session.guildId, {
        title: 'Falha ao anunciar no chat de filmes',
        description: `${thread.url}\n\`${err.message}\``,
        level: LogLevel.error,
      });
    }
  }

  await ctx.logger.log(session.guildId, {
    title: `${existing ? '♻️ Filme publicado novamente' : '📌 Filme publicado'}: ${movie.title}${movie.year ? ` (${movie.year})` : ''}`,
    description: [
      `**Por:** <@${author.id}>`,
      `**Tópico:** ${thread.url}`,
      movie.imdbUrl && `**IMDb:** ${movie.imdbUrl}`,
      `**Busca:** \`${session.query}\``,
    ]
      .filter(Boolean)
      .join('\n'),
    level: existing ? LogLevel.warn : LogLevel.success,
    user: author,
    thumbnail: movie.poster,
  });

  return interaction.editReply(publishedView(movie, thread, warnings));
}
