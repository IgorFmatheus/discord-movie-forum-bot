import type { Locale } from '../i18n/index.js';

/** Supported movie data sources. */
export type MovieSourceName = 'tmdb' | 'omdb';

/** Summary item shown in the search results list. */
export interface SearchResult {
  readonly source: MovieSourceName;
  /** ID in the source (TMDB: number; OMDb: IMDb ID `tt…`). */
  readonly id: string;
  readonly title: string;
  readonly originalTitle: string | null;
  readonly year: string;
  readonly poster: string | null;
  readonly overview: string | null;
}

export interface DetailsOptions {
  /** Language of titles, plot, genres, dates and age rating. Defaults to DEFAULT_LOCALE. */
  readonly locale?: Locale | undefined;
}

export interface SearchOptions extends DetailsOptions {
  readonly year?: number | undefined;
}

/** Ratings and data only IMDb (via OMDb) provides. */
export interface ImdbData {
  imdbRating: string | null;
  imdbVotes: string | null;
  metascore: string | null;
  rottenTomatoes: string | null;
  awards: string | null;
  boxOffice: string | null;
}

/**
 * Full, normalized movie. Field names are the same ones used as
 * `{{field}}` in the templates under `templates/`.
 */
export interface Movie extends ImdbData {
  /** Unique key used to detect duplicates (IMDb ID or `tmdb-<id>`). */
  key: string;
  tmdbId: string | null;
  tmdbUrl: string | null;
  imdbId: string | null;
  imdbUrl: string | null;
  title: string;
  originalTitle: string | null;
  tagline: string | null;
  year: string | null;
  released: string | null;
  runtime: string | null;
  rated: string | null;
  genreList: string[];
  genres: string;
  director: string | null;
  writer: string | null;
  actors: string | null;
  plot: string | null;
  language: string | null;
  country: string | null;
  poster: string | null;
  tmdbRating: string | null;
}

/** Contract of a movie data source (TMDB, OMDb...). */
export interface MovieProvider {
  readonly name: MovieSourceName;
  search(query: string, options?: SearchOptions): Promise<SearchResult[]>;
  getDetails(id: string, options?: DetailsOptions): Promise<Movie | null>;
}
