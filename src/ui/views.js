/**
 * Telas da busca de filmes usando os "Components V2" do Discord, que permitem
 * mostrar a capa ao lado do texto e um botão por resultado.
 */
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
  escapeMarkdown,
} from 'discord.js';
import { truncate } from '../services/template.js';
import { IMDB_YELLOW } from '../services/forum.js';

export const PAGE_SIZE = 5;
const V2 = MessageFlags.IsComponentsV2;

const text = (content) => new TextDisplayBuilder().setContent(content);
const separator = () => new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small);
const button = (customId, label, style = ButtonStyle.Secondary, emoji) => {
  const b = new ButtonBuilder().setCustomId(customId).setLabel(label).setStyle(style);
  return emoji ? b.setEmoji(emoji) : b;
};
const linkButton = (url, label) => new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(url).setLabel(label);
const row = (...buttons) => new ActionRowBuilder().addComponents(buttons);

/** Texto + capa à direita (ou só o texto se não houver capa). */
function withPoster(container, content, posterUrl, alt) {
  if (!posterUrl) return container.addTextDisplayComponents(text(content));
  return container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(text(content))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(posterUrl).setDescription(truncate(alt, 1000))),
  );
}

export const pageCount = (session) => Math.max(1, Math.ceil(session.results.length / PAGE_SIZE));

/** Mensagem simples (para respostas em mensagens que já usam Components V2). */
export function textView(content) {
  return { flags: V2, components: [text(content)] };
}

/** Lista de resultados: capa, título, ano e um botão "Escolher" por filme. */
export function resultsView(session) {
  const { id, results, page, query } = session;
  const pages = pageCount(session);
  const start = page * PAGE_SIZE;

  const container = new ContainerBuilder()
    .setAccentColor(IMDB_YELLOW)
    .addTextDisplayComponents(
      text(
        `## 🔎 Resultados para "${escapeMarkdown(query)}"\n` +
          `${results.length} filme(s) encontrado(s) · página ${page + 1} de ${pages}\n` +
          '-# Clique em **Escolher** no filme que você procura.',
      ),
    );

  results.slice(start, start + PAGE_SIZE).forEach((r, i) => {
    const lines = [`### ${escapeMarkdown(r.title)} (${r.year})`];
    if (r.originalTitle) lines.push(`*${escapeMarkdown(r.originalTitle)}*`);
    if (r.overview) lines.push(`-# ${escapeMarkdown(truncate(r.overview, 150))}`);

    container.addSeparatorComponents(separator());
    withPoster(container, lines.join('\n'), r.poster, `Capa de ${r.title}`);
    container.addActionRowComponents(row(button(`filme:pick:${id}:${start + i}`, 'Escolher', ButtonStyle.Primary, '✅')));
  });

  const nav = row(
    button(`filme:page:${id}:${page - 1}`, 'Anterior', ButtonStyle.Secondary, '◀️').setDisabled(page === 0),
    button(`filme:cancel:${id}`, 'Cancelar', ButtonStyle.Secondary),
    button(`filme:page:${id}:${page + 1}`, 'Próxima', ButtonStyle.Secondary, '▶️').setDisabled(page >= pages - 1),
  );

  return { flags: V2, components: [container, nav] };
}

/** Prévia do filme escolhido, com o botão para publicar no fórum. */
export function previewView(session, movie, { existing = null, canForce = false } = {}) {
  const head = [`## ${escapeMarkdown(movie.title)}${movie.year ? ` (${movie.year})` : ''}`];
  if (movie.originalTitle) head.push(`*${escapeMarkdown(movie.originalTitle)}*`);
  if (movie.tagline) head.push(`> ${escapeMarkdown(movie.tagline)}`);

  const facts = [
    ['🎭 Gênero', movie.genres],
    ['🎬 Direção', movie.director],
    ['⭐ Elenco', movie.actors],
    ['⏱️ Duração', movie.runtime],
    ['🔞 Classificação', movie.rated],
    ['📊 IMDb', movie.imdbRating && movie.imdbRating !== 'N/A' ? `${movie.imdbRating}/10 (${movie.imdbVotes} votos)` : null],
  ]
    .filter(([, v]) => v && v !== 'N/A')
    .map(([k, v]) => `**${k}:** ${escapeMarkdown(v)}`);

  const container = new ContainerBuilder().setAccentColor(IMDB_YELLOW);
  withPoster(container, [...head, '', ...facts].join('\n'), movie.poster, `Capa de ${movie.title}`);
  if (movie.plot) {
    container.addSeparatorComponents(separator()).addTextDisplayComponents(text(escapeMarkdown(truncate(movie.plot, 800))));
  }
  if (existing) {
    container
      .addSeparatorComponents(separator())
      .addTextDisplayComponents(
        text(
          `⚠️ Este filme já tem um tópico no fórum: ${existing.url}` +
            (canForce ? '' : '\n-# Apenas moderadores podem publicar novamente.'),
        ),
      );
  }

  const buttons = [];
  if (!existing) buttons.push(button(`filme:publish:${session.id}`, 'Publicar no fórum', ButtonStyle.Success, '📌'));
  else {
    buttons.push(linkButton(existing.url, 'Ver tópico'));
    if (canForce) buttons.push(button(`filme:force:${session.id}`, 'Publicar mesmo assim', ButtonStyle.Danger));
  }
  if (session.results.length > 1) buttons.push(button(`filme:back:${session.id}`, 'Voltar', ButtonStyle.Secondary, '◀️'));
  buttons.push(button(`filme:cancel:${session.id}`, 'Cancelar', ButtonStyle.Secondary));

  return { flags: V2, components: [container, row(...buttons)] };
}

export function publishedView(movie, thread, warnings = []) {
  const lines = [`✅ **${escapeMarkdown(movie.title)}** foi publicado no fórum!`, ...warnings.map((w) => `-# ⚠️ ${w}`)];
  return { flags: V2, components: [text(lines.join('\n')), row(linkButton(thread.url, 'Abrir tópico'))] };
}
