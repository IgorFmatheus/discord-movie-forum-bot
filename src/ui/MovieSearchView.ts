import {
  ButtonStyle,
  ContainerBuilder,
  SectionBuilder,
  ThumbnailBuilder,
  escapeMarkdown,
  type ButtonBuilder,
} from 'discord.js';
import { CustomId } from '../core/CustomId.js';
import type { Messages } from '../i18n/index.js';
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
 * to the text and a "pick" button on each result. Texts come from `Messages`,
 * in the guild's language.
 */
export class MovieSearchView {
  static readonly PAGE_SIZE = 5;

  constructor(private readonly prefix: string) {}

  static pageCount(state: Pick<MovieSearchState, 'results'>): number {
    return Math.max(1, Math.ceil(state.results.length / MovieSearchView.PAGE_SIZE));
  }

  /** Paginated list: poster, title, original title, year and a pick button. */
  results(session: Session<MovieSearchState>, t: Messages): ComponentsV2Message {
    const { results, page, query } = session;
    const pages = MovieSearchView.pageCount(session);
    const start = page * MovieSearchView.PAGE_SIZE;

    const container = new ContainerBuilder()
      .setAccentColor(IMDB_YELLOW)
      .addTextDisplayComponents(
        UI.text(`${t.search.header(escapeMarkdown(query), results.length, page + 1, pages)}\n-# ${t.search.hint}`),
      );

    results.slice(start, start + MovieSearchView.PAGE_SIZE).forEach((result, i) => {
      const lines = [`### ${escapeMarkdown(result.title)} (${result.year})`];
      if (result.originalTitle) lines.push(`*${escapeMarkdown(result.originalTitle)}*`);
      if (result.overview) lines.push(`-# ${escapeMarkdown(truncate(result.overview, 150))}`);

      container.addSeparatorComponents(UI.separator());
      this.addWithPoster(container, lines.join('\n'), result.poster, t.search.posterAlt(result.title));
      container.addActionRowComponents(
        UI.row(UI.button(this.id(SearchAction.pick, session.id, start + i), t.search.pick, ButtonStyle.Primary)),
      );
    });

    const nav = UI.row(
      UI.button(this.id(SearchAction.page, session.id, page - 1), t.search.previous, ButtonStyle.Secondary).setDisabled(page === 0),
      UI.button(this.id(SearchAction.cancel, session.id), t.common.cancel),
      UI.button(this.id(SearchAction.page, session.id, page + 1), t.search.next, ButtonStyle.Secondary).setDisabled(page >= pages - 1),
    );

    return { flags: UI.V2, components: [container, nav] };
  }

  /** Preview of the chosen movie, with the publish button. */
  preview(
    session: Session<MovieSearchState>,
    movie: Movie,
    t: Messages,
    { existingUrl = null, canForce = false }: PreviewOptions = {},
  ): ComponentsV2Message {
    const head = [`## ${escapeMarkdown(ForumPublisher.displayTitle(movie))}`];
    if (movie.originalTitle) head.push(`*${escapeMarkdown(movie.originalTitle)}*`);
    if (movie.tagline) head.push(`> ${escapeMarkdown(movie.tagline)}`);

    const labels = t.preview.fields;
    const votes = movie.imdbVotes ? ` (${t.preview.votes(movie.imdbVotes)})` : '';
    const facts: [string, string | null][] = [
      [labels.genre, movie.genres || null],
      [labels.director, movie.director],
      [labels.cast, movie.actors],
      [labels.runtime, movie.runtime],
      [labels.rating, movie.rated],
      [labels.imdb, movie.imdbRating ? `${movie.imdbRating}/10${votes}` : null],
    ];
    const factLines = facts.filter(([, v]) => v).map(([k, v]) => `**${k}:** ${escapeMarkdown(v!)}`);

    const container = new ContainerBuilder().setAccentColor(IMDB_YELLOW);
    this.addWithPoster(container, [...head, '', ...factLines].join('\n'), movie.poster, t.search.posterAlt(movie.title));

    if (movie.plot) {
      container.addSeparatorComponents(UI.separator()).addTextDisplayComponents(UI.text(escapeMarkdown(truncate(movie.plot, 800))));
    }
    if (existingUrl) {
      const note = canForce ? '' : `\n-# ${t.preview.onlyModerators}`;
      container
        .addSeparatorComponents(UI.separator())
        .addTextDisplayComponents(UI.text(`${t.preview.alreadyPublished(existingUrl)}${note}`));
    }

    const buttons: ButtonBuilder[] = [];
    if (!existingUrl) {
      buttons.push(UI.button(this.id(SearchAction.publish, session.id), t.preview.publish, ButtonStyle.Success));
    } else {
      buttons.push(UI.link(existingUrl, t.preview.viewThread));
      if (canForce) buttons.push(UI.button(this.id(SearchAction.force, session.id), t.preview.publishAnyway, ButtonStyle.Danger));
    }
    if (session.results.length > 1) buttons.push(UI.button(this.id(SearchAction.back, session.id), t.preview.back, ButtonStyle.Secondary));
    buttons.push(UI.button(this.id(SearchAction.cancel, session.id), t.common.cancel));

    return { flags: UI.V2, components: [container, UI.row(...buttons)] };
  }

  published(movie: Movie, threadUrl: string, t: Messages, warnings: readonly string[] = []): ComponentsV2Message {
    const lines = [t.published(escapeMarkdown(movie.title)), ...warnings.map((w) => `-# ${w}`)];
    return { flags: UI.V2, components: [UI.text(lines.join('\n')), UI.row(UI.link(threadUrl, t.common.openThread))] };
  }

  private id(action: SearchAction, sessionId: string, ...args: number[]): string {
    return CustomId.build(this.prefix, action, sessionId, ...args);
  }

  /** Text with the poster on the right (or text only when there is no poster). */
  private addWithPoster(container: ContainerBuilder, content: string, posterUrl: string | null, posterAlt: string): void {
    if (!posterUrl) {
      container.addTextDisplayComponents(UI.text(content));
      return;
    }
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(UI.text(content))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(posterUrl).setDescription(truncate(posterAlt, 1000))),
    );
  }
}
