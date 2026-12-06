import type { Movie, SearchResult } from './movie.js';

/** State of an ongoing /movie search. */
export interface MovieSearchState {
  userId: string;
  guildId: string;
  query: string;
  results: SearchResult[];
  page: number;
  movie?: Movie;
}
