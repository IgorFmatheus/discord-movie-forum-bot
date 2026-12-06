/**
 * Cliente da OMDb API (https://www.omdbapi.com), que serve dados do IMDb
 * (título, elenco, notas, pôster...) indexados pelo ID do IMDb (tt1234567).
 */
const BASE_URL = 'https://www.omdbapi.com/';

const GENRES_PT = {
  Action: 'Ação', Adventure: 'Aventura', Animation: 'Animação', Biography: 'Biografia',
  Comedy: 'Comédia', Crime: 'Crime', Documentary: 'Documentário', Drama: 'Drama',
  Family: 'Família', Fantasy: 'Fantasia', 'Film-Noir': 'Noir', History: 'História',
  Horror: 'Terror', Music: 'Música', Musical: 'Musical', Mystery: 'Mistério',
  Romance: 'Romance', 'Sci-Fi': 'Ficção Científica', Short: 'Curta', Sport: 'Esporte',
  Thriller: 'Suspense', War: 'Guerra', Western: 'Faroeste',
};

const IMDB_ID = /tt\d{7,10}/;

/** Extrai um ID do IMDb de um texto (ID puro ou URL do IMDb). */
export function extractImdbId(text) {
  return text?.match(IMDB_ID)?.[0] ?? null;
}

export class OmdbClient {
  constructor(apiKey, { genreLanguage = 'pt', fetchImpl = fetch } = {}) {
    if (!apiKey) throw new Error('OMDB_API_KEY não configurada.');
    this.apiKey = apiKey;
    this.genreLanguage = genreLanguage;
    this.fetch = fetchImpl;
    this.cache = new Map();
  }

  async #request(params) {
    const url = new URL(BASE_URL);
    url.search = new URLSearchParams({ apikey: this.apiKey, ...params }).toString();

    const res = await this.fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`OMDb respondeu HTTP ${res.status}`);
    const body = await res.json();
    if (body.Response === 'False') {
      // "Movie not found!" / "Too many results." não são erros fatais
      return null;
    }
    return body;
  }

  /** Busca por título. Retorna até 10 resultados resumidos. */
  async search(query, { type = 'movie', year } = {}) {
    const params = { s: query.trim(), type };
    if (year) params.y = String(year);
    const body = await this.#request(params);
    return (body?.Search ?? []).map((m) => ({
      imdbId: m.imdbID,
      title: m.Title,
      year: m.Year,
      poster: m.Poster !== 'N/A' ? m.Poster : null,
    }));
  }

  /** Detalhes completos de um filme pelo ID do IMDb. */
  async getById(imdbId) {
    if (this.cache.has(imdbId)) return this.cache.get(imdbId);
    const body = await this.#request({ i: imdbId, plot: 'full' });
    const movie = body ? this.#normalize(body) : null;
    if (movie) this.cache.set(imdbId, movie);
    return movie;
  }

  /** Aceita ID/URL do IMDb ou um título; retorna o filme mais provável. */
  async resolve(input) {
    const id = extractImdbId(input);
    if (id) return this.getById(id);
    const exact = await this.#request({ t: input.trim(), type: 'movie', plot: 'full' });
    return exact ? this.#normalize(exact) : null;
  }

  #normalize(m) {
    const genreList = (m.Genre ?? '')
      .split(',')
      .map((g) => g.trim())
      .filter((g) => g && g !== 'N/A')
      .map((g) => (this.genreLanguage === 'pt' ? GENRES_PT[g] ?? g : g));

    const rating = (source) => m.Ratings?.find((r) => r.Source === source)?.Value;

    return {
      imdbId: m.imdbID,
      imdbUrl: `https://www.imdb.com/title/${m.imdbID}/`,
      title: m.Title,
      year: m.Year,
      rated: m.Rated,
      released: m.Released,
      runtime: m.Runtime,
      genreList,
      genres: genreList.join(', '),
      director: m.Director,
      writer: m.Writer,
      actors: m.Actors,
      plot: m.Plot,
      language: m.Language,
      country: m.Country,
      awards: m.Awards,
      poster: m.Poster && m.Poster !== 'N/A' ? m.Poster : null,
      imdbRating: m.imdbRating,
      imdbVotes: m.imdbVotes,
      metascore: m.Metascore,
      rottenTomatoes: rating('Rotten Tomatoes'),
      boxOffice: m.BoxOffice,
      type: m.Type,
    };
  }
}
