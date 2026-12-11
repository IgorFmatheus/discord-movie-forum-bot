import { messages, type MovieFormat } from '../../i18n/index.js';
import type { DetailsOptions, Movie, MovieProvider, SearchOptions, SearchResult } from '../../types/movie.js';
import { HttpJsonClient, type HttpClientOptions } from './HttpJsonClient.js';

// ---- TMDB response shapes (only the fields we use) ---------------------------

interface TmdbSearchItem {
  id: number;
  title: string;
  original_title?: string;
  release_date?: string;
  poster_path?: string | null;
  overview?: string;
}

interface TmdbSearchResponse {
  results?: TmdbSearchItem[];
}

export interface TmdbMovieDetails extends TmdbSearchItem {
  imdb_id?: string | null;
  tagline?: string;
  runtime?: number | null;
  vote_average?: number;
  genres?: { name: string }[];
  spoken_languages?: { name?: string; english_name?: string }[];
  production_countries?: { name: string }[];
  credits?: {
    crew?: { job: string; name: string }[];
    cast?: { name: string }[];
  };
  release_dates?: {
    results?: { iso_3166_1: string; release_dates: { certification: string }[] }[];
  };
}

/**
 * TMDB (https://www.themoviedb.org): used for SEARCH because it accepts titles in
 * any language ("O Exorcista"), returns posters and exposes each movie's IMDb ID.
 * Titles, plot, genres and age rating come in the requested locale.
 */
export class TmdbProvider extends HttpJsonClient implements MovieProvider {
  static readonly API_URL = 'https://api.themoviedb.org/3';
  static readonly IMAGE_URL = 'https://image.tmdb.org/t/p/';
  private static readonly WRITER_JOBS = new Set(['Screenplay', 'Writer', 'Novel', 'Story', 'Author']);

  readonly name = 'tmdb' as const;

  constructor(
    private readonly apiKey: string,
    http: HttpClientOptions = {},
  ) {
    super('TMDB', http);
  }

  async search(query: string, { year, locale }: SearchOptions = {}): Promise<SearchResult[]> {
    const format = messages(locale).format;
    const params: Record<string, string> = { query: query.trim(), include_adult: 'false', region: format.region };
    if (year) params.year = String(year);
    const body = await this.request<TmdbSearchResponse>('/search/movie', format, params);

    return (body?.results ?? []).map((m) => ({
      source: this.name,
      id: String(m.id),
      title: m.title,
      originalTitle: TmdbProvider.differentTitle(m),
      year: m.release_date?.slice(0, 4) || '????',
      poster: TmdbProvider.image(m.poster_path, 'w342'),
      overview: m.overview || null,
    }));
  }

  async getDetails(id: string, { locale }: DetailsOptions = {}): Promise<Movie | null> {
    const format = messages(locale).format;
    const details = await this.request<TmdbMovieDetails>(`/movie/${encodeURIComponent(id)}`, format, {
      append_to_response: 'credits,release_dates',
    });
    return details ? TmdbProvider.toMovie(details, format) : null;
  }

  /** Maps a TMDB response to `Movie`, formatting dates and age rating for the locale. */
  static toMovie(m: TmdbMovieDetails, format: MovieFormat = messages().format): Movie {
    const crew = m.credits?.crew ?? [];
    const genreList = (m.genres ?? []).map((g) => g.name);
    const imdbId = m.imdb_id || null;
    const names = (list: { name: string }[], limit?: number) =>
      [...new Set(list.map((x) => x.name))].slice(0, limit).join(', ') || null;

    return {
      key: imdbId ?? `tmdb-${m.id}`,
      tmdbId: String(m.id),
      tmdbUrl: `https://www.themoviedb.org/movie/${m.id}`,
      imdbId,
      imdbUrl: imdbId ? `https://www.imdb.com/title/${imdbId}/` : null,
      title: m.title,
      originalTitle: TmdbProvider.differentTitle(m),
      tagline: m.tagline || null,
      year: m.release_date?.slice(0, 4) || null,
      released: m.release_date ? format.date(m.release_date) : null,
      runtime: TmdbProvider.formatRuntime(m.runtime),
      rated: TmdbProvider.certification(m, format),
      genreList,
      genres: genreList.join(', '),
      director: names(crew.filter((c) => c.job === 'Director')),
      writer: names(crew.filter((c) => TmdbProvider.WRITER_JOBS.has(c.job)), 3),
      actors: names(m.credits?.cast ?? [], 5),
      plot: m.overview || null,
      language: (m.spoken_languages ?? []).map((l) => l.name || l.english_name).filter(Boolean).join(', ') || null,
      country: names(m.production_countries ?? []),
      poster: TmdbProvider.image(m.poster_path, 'w500'),
      tmdbRating: m.vote_average ? m.vote_average.toFixed(1) : null,
      // Filled in by OMDb (IMDb), when configured
      imdbRating: null,
      imdbVotes: null,
      metascore: null,
      rottenTomatoes: null,
      awards: null,
      boxOffice: null,
    };
  }

  private request<T>(pathname: string, format: MovieFormat, params: Record<string, string>): Promise<T | null> {
    const url = new URL(TmdbProvider.API_URL + pathname);
    const query: Record<string, string> = { language: format.tmdbLanguage, ...params };
    const headers: Record<string, string> = {};
    // Accepts both the "API Read Access Token" (JWT) and the v3 "API Key"
    if (this.apiKey.startsWith('eyJ')) headers.Authorization = `Bearer ${this.apiKey}`;
    else query.api_key = this.apiKey;
    url.search = new URLSearchParams(query).toString();
    return this.getJson<T>(url, headers);
  }

  /** Age rating in the locale's country (BR: "18 anos", US: "R"). */
  private static certification(m: TmdbMovieDetails, format: MovieFormat): string | null {
    const cert = m.release_dates?.results
      ?.find((r) => r.iso_3166_1 === format.region)
      ?.release_dates.find((d) => d.certification)?.certification;
    return cert ? format.certification(cert) : null;
  }

  private static differentTitle(m: TmdbSearchItem): string | null {
    return m.original_title && m.original_title !== m.title ? m.original_title : null;
  }

  private static image(path: string | null | undefined, size: string): string | null {
    return path ? `${TmdbProvider.IMAGE_URL}${size}${path}` : null;
  }

  private static formatRuntime(minutes: number | null | undefined): string | null {
    if (!minutes) return null;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min`;
  }
}
