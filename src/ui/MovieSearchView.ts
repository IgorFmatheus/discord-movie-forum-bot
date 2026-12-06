import {
  ButtonStyle,
  ContainerBuilder,
  SectionBuilder,
  ThumbnailBuilder,
  escapeMarkdown,
  type ButtonBuilder,
} from 'discord.js';
import { CustomId } from '../core/CustomId.js';
import { IMDB_YELLOW, ForumPublisher } from '../services/ForumPublisher.js';
import type { Session } from '../services/SessionManager.js';
import type { Movie } from '../types/movie.js';
import type { MovieSearchState } from '../types/session.js';
import { truncate } from '../utils/text.js';
import { UI, type ComponentsV2Message } from './components.js';

/** Search button actions (part of the custom_id). */
export const SearchAction = {
  page: 'page',
  pick: 'pick',
  back: 'back',
  cancel: 'cancel',
  publish: 'publish',
  force: 'force',
} as const;

export type SearchAction = (typeof SearchAction)[keyof typeof SearchAction];

export interface PreviewOptions {
  /** URL of the existing thread for this movie, if any. */
  existingUrl?: string | null;
  /** Whether the user may publish a duplicate movie again. */
  canForce?: boolean;
}

/**
 * Movie search screens. Uses Discord "Components V2" to show the poster next
 * to the text and a "pick" button on each result.
 */
export class MovieSearchView {
  static readonly PAGE_SIZE = 5;

  constructor(private readonly prefix: string) {}

  static pageCount(state: Pick<MovieSearchState, 'results'>): number {
    return Math.max(1, Math.ceil(state.results.length / MovieSearchView.PAGE_SIZE));
  }

  /** Paginated list: poster, title, original title, year and a pick button. */
  results(session: Session<MovieSearchState>): ComponentsV2Message {
    const { results, page, query } = session;
    const pages = MovieSearchView.pageCount(session);
    const start = page * MovieSearchView.PAGE_SIZE;

    const container = new ContainerBuilder()
      .setAccentColor(IMDB_YELLOW)
      .addTextDisplayComponents(
        UI.text(
          `## 🔎 Resultados para "${escapeMarkdown(query)}"\n` +
            `${results.length} filme(s) encontrado(s) · página ${page + 1} de ${pages}\n` +
            '-# Clique em **Escolher** no filme que você procura.',
        ),
      );

    results.slice(start, start + MovieSearchView.PAGE_SIZE).forEach((result, i) => {
      const lines = [`### ${escapeMarkdown(result.title)} (${result.year})`];
      if (result.originalTitle) lines.push(`*${escapeMarkdown(result.originalTitle)}*`);
      if (result.overview) lines.push(`-# ${escapeMarkdown(truncate(result.overview, 150))}`);

      container.addSeparatorComponents(UI.separator());
      this.addWithPoster(container, lines.join('\n'), result.poster, result.title);
      container.addActionRowComponents(
        UI.row(UI.button(this.id(SearchAction.pick, session.id, start + i), 'Escolher', ButtonStyle.Primary, '✅')),
      );
    });

    const nav = UI.row(
      UI.button(this.id(SearchAction.page, session.id, page - 1), 'Anterior', ButtonStyle.Secondary, '◀️').setDisabled(page === 0),
      UI.button(this.id(SearchAction.cancel, session.id), 'Cancelar'),
      UI.button(this.id(SearchAction.page, session.id, page + 1), 'Próxima', ButtonStyle.Secondary, '▶️').setDisabled(page >= pages - 1),
    );

    return { flags: UI.V2, components: [container, nav] };
  }

  /** Preview of the chosen movie, with the publish button. */
  preview(session: Session<MovieSearchState>, movie: Movie, { existingUrl = null, canForce = false }: PreviewOptions = {}): ComponentsV2Message {
    const head = [`## ${escapeMarkdown(ForumPublisher.displayTitle(movie))}`];
    if (movie.originalTitle) head.push(`*${escapeMarkdown(movie.originalTitle)}*`);
    if (movie.tagline) head.push(`> ${escapeMarkdown(movie.tagline)}`);

    const facts: [string, string | null][] = [
      ['🎭 Gênero', movie.genres || null],
      ['🎬 Direção', movie.director],
      ['⭐ Elenco', movie.actors],
      ['⏱️ Duração', movie.runtime],
      ['🔞 Classificação', movie.rated],
      ['📊 IMDb', movie.imdbRating ? `${movie.imdbRating}/10${movie.imdbVotes ? ` (${movie.imdbVotes} votos)` : ''}` : null],
    ];
    const factLines = facts.filter(([, v]) => v).map(([k, v]) => `**${k}:** ${escapeMarkdown(v!)}`);

    const container = new ContainerBuilder().setAccentColor(IMDB_YELLOW);
    this.addWithPoster(container, [...head, '', ...factLines].join('\n'), movie.poster, movie.title);

    if (movie.plot) {
      container.addSeparatorComponents(UI.separator()).addTextDisplayComponents(UI.text(escapeMarkdown(truncate(movie.plot, 800))));
    }
    if (existingUrl) {
      const note = canForce ? '' : '\n-# Apenas moderadores podem publicar novamente.';
      container
        .addSeparatorComponents(UI.separator())
        .addTextDisplayComponents(UI.text(`⚠️ Este filme já tem um tópico no fórum: ${existingUrl}${note}`));
    }

    const buttons: ButtonBuilder[] = [];
    if (!existingUrl) {
      buttons.push(UI.button(this.id(SearchAction.publish, session.id), 'Publicar no fórum', ButtonStyle.Success, '📌'));
    } else {
      buttons.push(UI.link(existingUrl, 'Ver tópico'));
      if (canForce) buttons.push(UI.button(this.id(SearchAction.force, session.id), 'Publicar mesmo assim', ButtonStyle.Danger));
    }
    if (session.results.length > 1) buttons.push(UI.button(this.id(SearchAction.back, session.id), 'Voltar', ButtonStyle.Secondary, '◀️'));
    buttons.push(UI.button(this.id(SearchAction.cancel, session.id), 'Cancelar'));

    return { flags: UI.V2, components: [container, UI.row(...buttons)] };
  }

  published(movie: Movie, threadUrl: string, warnings: readonly string[] = []): ComponentsV2Message {
    const lines = [`✅ **${escapeMarkdown(movie.title)}** foi publicado no fórum!`, ...warnings.map((w) => `-# ⚠️ ${w}`)];
    return { flags: UI.V2, components: [UI.text(lines.join('\n')), UI.row(UI.link(threadUrl, 'Abrir tópico', '💬'))] };
  }

  private id(action: SearchAction, sessionId: string, ...args: number[]): string {
    return CustomId.build(this.prefix, action, sessionId, ...args);
  }

  /** Text with the poster on the right (or text only when there is no poster). */
  private addWithPoster(container: ContainerBuilder, content: string, posterUrl: string | null, title: string): void {
    if (!posterUrl) {
      container.addTextDisplayComponents(UI.text(content));
      return;
    }
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(UI.text(content))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(posterUrl).setDescription(truncate(`Capa de ${title}`, 1000))),
    );
  }
}
