import type { Movie, MovieProvider, SearchOptions, SearchResult } from '../../types/movie.js';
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

export interface TmdbOptions extends HttpClientOptions {
  language?: string;
  region?: string;
}

/**
 * TMDB (https://www.themoviedb.org): used for SEARCH because it accepts Portuguese
 * titles ("O Exorcista"), returns posters and exposes each movie's IMDb ID.
 */
export class TmdbProvider extends HttpJsonClient implements MovieProvider {
  static readonly API_URL = 'https://api.themoviedb.org/3';
  static readonly IMAGE_URL = 'https://image.tmdb.org/t/p/';
  private static readonly WRITER_JOBS = new Set(['Screenplay', 'Writer', 'Novel', 'Story', 'Author']);

  readonly name = 'tmdb' as const;
  private readonly language: string;
  private readonly region: string;

  constructor(
    private readonly apiKey: string,
    { language = 'pt-BR', region = 'BR', ...http }: TmdbOptions = {},
  ) {
    super('TMDB', http);
    this.language = language;
    this.region = region;
  }

  async search(query: string, { year }: SearchOptions = {}): Promise<SearchResult[]> {
    const params: Record<string, string> = { query: query.trim(), include_adult: 'false', region: this.region };
    if (year) params.year = String(year);
    const body = await this.request<TmdbSearchResponse>('/search/movie', params);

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

  async getDetails(id: string): Promise<Movie | null> {
    const details = await this.request<TmdbMovieDetails>(`/movie/${encodeURIComponent(id)}`, {
      append_to_response: 'credits,release_dates',
    });
    return details ? this.toMovie(details) : null;
  }

  /** Maps a TMDB response to `Movie`. */
  toMovie(m: TmdbMovieDetails): Movie {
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
      released: TmdbProvider.formatDate(m.release_date),
      runtime: TmdbProvider.formatRuntime(m.runtime),
      rated: TmdbProvider.formatCertification(this.certification(m)),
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

  private request<T>(pathname: string, params: Record<string, string>): Promise<T | null> {
    const url = new URL(TmdbProvider.API_URL + pathname);
    const query: Record<string, string> = { language: this.language, ...params };
    const headers: Record<string, string> = {};
    // Accepts both the "API Read Access Token" (JWT) and the v3 "API Key"
    if (this.apiKey.startsWith('eyJ')) headers.Authorization = `Bearer ${this.apiKey}`;
    else query.api_key = this.apiKey;
    url.search = new URLSearchParams(query).toString();
    return this.getJson<T>(url, headers);
  }

  private certification(m: TmdbMovieDetails): string | null {
    return (
      m.release_dates?.results
        ?.find((r) => r.iso_3166_1 === this.region)
        ?.release_dates.find((d) => d.certification)?.certification ?? null
    );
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

  private static formatCertification(cert: string | null): string | null {
    if (!cert) return null;
    if (cert === 'L') return 'Livre';
    return /^\d+$/.test(cert) ? `${cert} anos` : cert;
  }

  private static formatDate(iso: string | undefined): string | null {
    if (!iso) return null;
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }
}
