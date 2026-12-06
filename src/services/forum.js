import { ChannelFlags, ChannelType, EmbedBuilder } from 'discord.js';
import { buildPost } from './template.js';

const MAX_TAGS = 5;
const normalize = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Escolhe as tags do fórum que correspondem aos gêneros do filme
 * (comparação sem acento e sem diferenciar maiúsculas).
 */
export function pickTags(availableTags, genreList) {
  const wanted = new Set(genreList.map(normalize));
  return availableTags.filter((t) => wanted.has(normalize(t.name))).slice(0, MAX_TAGS).map((t) => t.id);
}

export function buildMovieEmbed(movie) {
  const embed = new EmbedBuilder()
    .setColor(0xf5c518) // amarelo IMDb
    .setTitle(`${movie.title} (${movie.year})`)
    .setURL(movie.imdbUrl)
    .setFooter({ text: 'Dados do IMDb via OMDb API' });
  if (movie.poster) embed.setImage(movie.poster);
  return embed;
}

export async function getForumChannel(client, channelId) {
  const channel = await client.channels.fetch(channelId);
  if (channel?.type !== ChannelType.GuildForum) {
    throw new Error(`O canal ${channelId} não é um canal de fórum.`);
  }
  return channel;
}

/** Retorna o tópico já existente para o filme, se ainda existir no Discord. */
export async function findExistingThread(forum, store, imdbId) {
  const entry = await store.get(imdbId);
  if (!entry) return null;
  const thread = await forum.threads.fetch(entry.threadId).catch(() => null);
  if (!thread) await store.delete(imdbId); // foi apagado manualmente
  return thread;
}

/** Cria o post do filme no fórum seguindo o modelo em templates/. */
export async function createMoviePost({ forum, store, movie, author }) {
  const { name, content } = await buildPost(movie);

  let appliedTags = pickTags(forum.availableTags, movie.genreList);
  if (appliedTags.length === 0 && forum.flags.has(ChannelFlags.RequireTag) && forum.availableTags.length) {
    const fallback = forum.availableTags.find((t) => normalize(t.name) === 'filme') ?? forum.availableTags[0];
    appliedTags = [fallback.id];
  }

  const thread = await forum.threads.create({
    name,
    appliedTags,
    message: { content, embeds: [buildMovieEmbed(movie)] },
    reason: `Post do filme ${movie.imdbId} criado por ${author?.tag ?? 'cine-bot'}`,
  });

  await store.set(movie.imdbId, {
    threadId: thread.id,
    title: movie.title,
    createdBy: author?.id ?? null,
    createdAt: new Date().toISOString(),
  });

  return thread;
}
