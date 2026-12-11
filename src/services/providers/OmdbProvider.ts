import { messages, type MovieFormat } from '../../i18n/index.js';
import type { DetailsOptions, Movie, MovieProvider, SearchOptions, SearchResult } from '../../types/movie.js';
import { isBlank } from '../../utils/text.js';
import { HttpJsonClient, type HttpClientOptions } from './HttpJsonClient.js';

// ---- OMDb response shapes (only the fields we use) --------------------------

interface OmdbError {
  Response: 'False';
  Error: string;
}

interface OmdbSearchResponse {
  Response: 'True';
  Search: { imdbID: string; Title: string; Year: string; Poster: string }[];
}

export interface OmdbMovieResponse {
  Response: 'True';
  imdbID: string;
  Title: string;
  Year?: string;
  Rated?: string;
  Released?: string;
  Runtime?: string;
  Genre?: string;
  Director?: string;
  Writer?: string;
  Actors?: string;
  Plot?: string;
  Language?: string;
  Country?: string;
  Awards?: string;
  Poster?: string;
  Ratings?: { Source: string; Value: string }[];
  Metascore?: string;
  imdbRating?: string;
  imdbVotes?: string;
  BoxOffice?: string;
}

/**
 * OMDb (https://www.omdbapi.com): IMDb data (rating, votes, Metacritic,
 * Rotten Tomatoes, awards), looked up by IMDb ID (`tt1234567`).
 * Title search only works with English titles.
 */
export class OmdbProvider extends HttpJsonClient implements MovieProvider {
  static readonly API_URL = 'https://www.omdbapi.com/';
  private static readonly IMDB_ID = /tt\d{7,10}/;

  readonly name = 'omdb' as const;
  /** Raw responses by IMDb ID: the same movie may be requested in several languages. */
  private readonly cache = new Map<string, OmdbMovieResponse>();

  constructor(
    private readonly apiKey: string,
    http: HttpClientOptions = {},
  ) {
    super('OMDb', http);
  }

  /** Extracts an IMDb ID from text (bare ID or IMDb URL). */
  static extractImdbId(text: string | null | undefined): string | null {
    return text?.match(OmdbProvider.IMDB_ID)?.[0] ?? null;
  }

  async search(query: string, { year }: SearchOptions = {}): Promise<SearchResult[]> {
    const params: Record<string, string> = { s: query.trim(), type: 'movie' };
    if (year) params.y = String(year);
    const body = await this.request<OmdbSearchResponse>(params);

    return (body?.Search ?? []).map((m) => ({
      source: this.name,
      id: m.imdbID,
      title: m.Title,
      originalTitle: null,
      year: m.Year,
      poster: OmdbProvider.clean(m.Poster),
      overview: null,
    }));
  }

  async getDetails(imdbId: string, { locale }: DetailsOptions = {}): Promise<Movie | null> {
    let body = this.cache.get(imdbId) ?? null;
    if (!body) {
      body = await this.request<OmdbMovieResponse>({ i: imdbId, plot: 'full' });
      if (!body) return null;
      this.cache.set(imdbId, body);
    }
    return OmdbProvider.toMovie(body, messages(locale).format);
  }

  /** Maps an OMDb response to `Movie`, translating genre names for the locale. */
  static toMovie(m: OmdbMovieResponse, format: MovieFormat = messages().format): Movie {
    const clean = OmdbProvider.clean;
    const genreList = (m.Genre ?? '')
      .split(',')
      .map((g) => g.trim())
      .filter((g) => !isBlank(g))
      .map((g) => format.genre(g));

    return {
      key: m.imdbID,
      tmdbId: null,
      tmdbUrl: null,
      imdbId: m.imdbID,
      imdbUrl: `https://www.imdb.com/title/${m.imdbID}/`,
      title: m.Title,
      originalTitle: null,
      tagline: null,
      year: clean(m.Year),
      released: clean(m.Released),
      runtime: clean(m.Runtime),
      rated: clean(m.Rated),
      genreList,
      genres: genreList.join(', '),
      director: clean(m.Director),
      writer: clean(m.Writer),
      actors: clean(m.Actors),
      plot: clean(m.Plot),
      language: clean(m.Language),
      country: clean(m.Country),
      poster: clean(m.Poster),
      tmdbRating: null,
      imdbRating: clean(m.imdbRating),
      imdbVotes: clean(m.imdbVotes),
      metascore: clean(m.Metascore),
      rottenTomatoes: clean(m.Ratings?.find((r) => r.Source === 'Rotten Tomatoes')?.Value),
      awards: clean(m.Awards),
      boxOffice: clean(m.BoxOffice),
    };
  }

  private async request<T extends { Response: 'True' }>(params: Record<string, string>): Promise<T | null> {
    const url = new URL(OmdbProvider.API_URL);
    url.search = new URLSearchParams({ apikey: this.apiKey, ...params }).toString();
    const body = await this.getJson<T | OmdbError>(url);
    // "Movie not found!" / "Too many results." come with Response=False
    return body && body.Response === 'True' ? (body as T) : null;
  }

  /** OMDb uses "N/A" for empty fields: convert to null. */
  private static clean(value: string | undefined): string | null {
    return isBlank(value) ? null : value;
  }
}
