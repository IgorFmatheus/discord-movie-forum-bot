import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelFlags,
  ChannelType,
  EmbedBuilder,
} from 'discord.js';
import { buildPost, truncate } from './template.js';

const MAX_TAGS = 5;
export const IMDB_YELLOW = 0xf5c518;

const normalize = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Escolhe as tags do fórum que correspondem aos gêneros do filme
 * (comparação sem acento e sem diferenciar maiúsculas).
 */
export function pickTags(availableTags, genreList) {
  const wanted = new Set(genreList.map(normalize));
  return availableTags.filter((t) => wanted.has(normalize(t.name))).slice(0, MAX_TAGS).map((t) => t.id);
}

export function buildPosterEmbed(movie) {
  const embed = new EmbedBuilder()
    .setColor(IMDB_YELLOW)
    .setTitle(`${movie.title}${movie.year ? ` (${movie.year})` : ''}`)
    .setFooter({ text: movie.imdbId ? 'Dados do IMDb' : 'Dados do TMDB' });
  const url = movie.imdbUrl ?? movie.tmdbUrl;
  if (url) embed.setURL(url);
  if (movie.poster) embed.setImage(movie.poster);
  return embed;
}

export async function getForumChannel(client, channelId) {
  const channel = channelId ? await client.channels.fetch(channelId).catch(() => null) : null;
  if (channel?.type !== ChannelType.GuildForum) {
    throw new Error('O fórum de filmes não foi encontrado. Um administrador precisa usar `/configurar`.');
  }
  return channel;
}

/** Retorna o tópico já existente para o filme, se ainda existir no Discord. */
export async function findExistingThread(forum, posts, movieKey) {
  const entry = await posts.get(forum.guildId, movieKey);
  if (!entry) return null;
  const thread = await forum.threads.fetch(entry.threadId).catch(() => null);
  if (!thread) await posts.delete(forum.guildId, movieKey); // foi apagado manualmente
  return thread;
}

/** Cria o post do filme no fórum seguindo o modelo em templates/. */
export async function createMoviePost({ forum, posts, movie, author }) {
  const { name, content } = await buildPost(movie);

  let appliedTags = pickTags(forum.availableTags, movie.genreList ?? []);
  if (appliedTags.length === 0 && forum.flags.has(ChannelFlags.RequireTag) && forum.availableTags.length) {
    const fallback = forum.availableTags.find((t) => normalize(t.name) === 'filme') ?? forum.availableTags[0];
    appliedTags = [fallback.id];
  }

  const thread = await forum.threads.create({
    name,
    appliedTags,
    message: { content, embeds: [buildPosterEmbed(movie)], allowedMentions: { parse: [] } },
    reason: `Filme ${movie.key} publicado por ${author.tag}`,
  });

  await posts.set(forum.guildId, movie.key, {
    threadId: thread.id,
    title: movie.title,
    year: movie.year,
    createdBy: author.id,
    createdAt: new Date().toISOString(),
  });

  return thread;
}

/** Anuncia o novo post no chat de filmes. */
export async function announceMovie(channel, { movie, thread, author }) {
  const embed = new EmbedBuilder()
    .setColor(IMDB_YELLOW)
    .setAuthor({ name: 'Novo filme no fórum' })
    .setTitle(`🎬 ${movie.title}${movie.year ? ` (${movie.year})` : ''}`)
    .setURL(thread.url)
    .setDescription(truncate(movie.plot ?? '', 300) || null)
    .addFields(
      ...[
        ['Gênero', movie.genres],
        ['Direção', movie.director],
        ['IMDb', movie.imdbRating && movie.imdbRating !== 'N/A' ? `⭐ ${movie.imdbRating}/10` : null],
      ]
        .filter(([, v]) => v)
        .map(([name, value]) => ({ name, value, inline: true })),
    )
    .setFooter({ text: `Publicado por ${author.displayName}`, iconURL: author.displayAvatarURL() });
  if (movie.poster) embed.setThumbnail(movie.poster);

  const button = new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(thread.url).setLabel('Abrir tópico').setEmoji('💬');
  return channel.send({ embeds: [embed], components: [new ActionRowBuilder().addComponents(button)] });
}
