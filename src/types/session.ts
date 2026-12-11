import type { Locale } from '../i18n/index.js';
import type { Movie, SearchResult } from './movie.js';

/** State of an ongoing /movie search. */
export interface MovieSearchState {
  userId: string;
  guildId: string;
  /** Guild language when the search started (results are already in it). */
  locale: Locale;
  query: string;
  results: SearchResult[];
  page: number;
  movie?: Movie;
}
