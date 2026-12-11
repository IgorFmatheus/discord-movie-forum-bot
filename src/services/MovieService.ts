import type { Locale } from '../i18n/index.js';
import type { ImdbData, Movie, MovieProvider, SearchOptions, SearchResult } from '../types/movie.js';

/** Fields only IMDb (via OMDb) provides. */
const IMDB_FIELDS = ['imdbRating', 'imdbVotes', 'metascore', 'rottenTomatoes', 'awards', 'boxOffice'] as const satisfies readonly (keyof ImdbData)[];

/** Fields OMDb fills in when TMDB lacks them. */
const FALLBACK_FIELDS = ['plot', 'poster', 'rated', 'director', 'writer', 'actors', 'runtime', 'year'] as const satisfies readonly (keyof Movie)[];

export interface MovieServiceOptions {
  /** Search source: accepts titles in any language (TMDB). */
  searchProvider: MovieProvider;
  /** IMDb data source (OMDb), used to enrich the details. */
  imdbProvider?: MovieProvider | null;
}

/**
 * Facade that combines the data sources:
 *  - search and details come from `searchProvider` (TMDB, or OMDb when it is the only one);
 *  - when `imdbProvider` is set, details are enriched with IMDb data.
 */
export class MovieService {
  private readonly searchProvider: MovieProvider;
  private readonly imdbProvider: MovieProvider | null;

  constructor({ searchProvider, imdbProvider = null }: MovieServiceOptions) {
    this.searchProvider = searchProvider;
    this.imdbProvider = imdbProvider !== searchProvider ? imdbProvider : null;
  }

  /** `true` when search understands titles in languages other than English. */
  get supportsLocalizedSearch(): boolean {
    return this.searchProvider.name === 'tmdb';
  }

  search(query: string, options?: SearchOptions): Promise<SearchResult[]> {
    return this.searchProvider.search(query, options);
  }

  async getDetails(result: SearchResult, locale?: Locale): Promise<Movie | null> {
    const provider = result.source === this.searchProvider.name ? this.searchProvider : this.imdbProvider;
    const movie = await provider?.getDetails(result.id, { locale });
    if (!movie) return null;
    if (this.imdbProvider && provider !== this.imdbProvider && movie.imdbId) {
      await this.enrichWithImdb(movie, movie.imdbId, locale);
    }
    return movie;
  }

  private async enrichWithImdb(movie: Movie, imdbId: string, locale?: Locale): Promise<void> {
    const imdb = await this.imdbProvider!.getDetails(imdbId, { locale }).catch((err: Error) => {
      console.warn(`IMDb data unavailable for ${imdbId}: ${err.message}`);
      return null;
    });
    if (!imdb) return;
    for (const field of IMDB_FIELDS) movie[field] = imdb[field];
    for (const field of FALLBACK_FIELDS) movie[field] ||= imdb[field];
  }
}
