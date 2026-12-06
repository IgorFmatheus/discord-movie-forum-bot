/**
 * Cliente do TMDB (https://www.themoviedb.org), usado para a BUSCA:
 * aceita títulos em português ("O Exorcista"), devolve capas e informa o
 * ID do IMDb de cada filme, que depois é usado para buscar as notas do IMDb.
 */
const API = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/';

const WRITER_JOBS = new Set(['Screenplay', 'Writer', 'Novel', 'Story', 'Author']);

const poster = (p, size) => (p ? `${IMG}${size}${p}` : null);

function formatRuntime(min) {
  if (!min) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min`;
}

function formatCertification(cert) {
  if (!cert) return null;
  if (cert === 'L') return 'Livre';
  return /^\d+$/.test(cert) ? `${cert} anos` : cert;
}

function formatDate(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

const unique = (list) => [...new Set(list)];

export function normalizeTmdb(m, region = 'BR') {
  const crew = m.credits?.crew ?? [];
  const cast = m.credits?.cast ?? [];
  const cert = m.release_dates?.results
    ?.find((r) => r.iso_3166_1 === region)
    ?.release_dates.find((d) => d.certification)?.certification;
  const genreList = (m.genres ?? []).map((g) => g.name);
  const imdbId = m.imdb_id || null;

  return {
    tmdbId: String(m.id),
    tmdbUrl: `https://www.themoviedb.org/movie/${m.id}`,
    imdbId,
    imdbUrl: imdbId ? `https://www.imdb.com/title/${imdbId}/` : null,
    title: m.title,
    originalTitle: m.original_title && m.original_title !== m.title ? m.original_title : null,
    tagline: m.tagline || null,
    year: m.release_date?.slice(0, 4) || null,
    released: formatDate(m.release_date),
    runtime: formatRuntime(m.runtime),
    rated: formatCertification(cert),
    genreList,
    genres: genreList.join(', '),
    director: unique(crew.filter((c) => c.job === 'Director').map((c) => c.name)).join(', ') || null,
    writer: unique(crew.filter((c) => WRITER_JOBS.has(c.job)).map((c) => c.name)).slice(0, 3).join(', ') || null,
    actors: cast.slice(0, 5).map((c) => c.name).join(', ') || null,
    plot: m.overview || null,
    language: (m.spoken_languages ?? []).map((l) => l.name || l.english_name).join(', ') || null,
    country: (m.production_countries ?? []).map((c) => c.name).join(', ') || null,
    poster: poster(m.poster_path, 'w500'),
    tmdbRating: m.vote_average ? m.vote_average.toFixed(1) : null,
  };
}

export class TmdbClient {
  constructor(apiKey, { language = 'pt-BR', region = 'BR', fetchImpl = fetch } = {}) {
    if (!apiKey) throw new Error('TMDB_API_KEY não configurada.');
    this.apiKey = apiKey;
    this.language = language;
    this.region = region;
    this.fetch = fetchImpl;
  }

  async #get(pathname, params = {}) {
    const url = new URL(API + pathname);
    const headers = { accept: 'application/json' };
    const query = { language: this.language, ...params };
    // Aceita tanto o "API Read Access Token" (JWT) quanto a "API Key" (v3)
    if (this.apiKey.startsWith('eyJ')) headers.Authorization = `Bearer ${this.apiKey}`;
    else query.api_key = this.apiKey;
    url.search = new URLSearchParams(query).toString();

    const res = await this.fetch(url, { headers, signal: AbortSignal.timeout(8000) });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`TMDB respondeu HTTP ${res.status}`);
    return res.json();
  }

  /** Busca por título (em português ou no original). Até 20 resultados. */
  async search(query, { year } = {}) {
    const params = { query: query.trim(), include_adult: 'false', region: this.region };
    if (year) params.year = String(year);
    const body = await this.#get('/search/movie', params);
    return (body?.results ?? []).map((m) => ({
      source: 'tmdb',
      id: String(m.id),
      title: m.title,
      originalTitle: m.original_title && m.original_title !== m.title ? m.original_title : null,
      year: m.release_date?.slice(0, 4) || '????',
      poster: poster(m.poster_path, 'w342'),
      overview: m.overview || null,
    }));
  }

  async getDetails(tmdbId) {
    const m = await this.#get(`/movie/${tmdbId}`, { append_to_response: 'credits,release_dates' });
    return m ? normalizeTmdb(m, this.region) : null;
  }
}
