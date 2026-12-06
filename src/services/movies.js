/**
 * Junta as fontes de dados:
 *  - TMDB (se configurado): busca em português, capas, elenco, sinopse em pt-BR
 *  - OMDb: dados do IMDb (nota, votos, Metacritic, Rotten Tomatoes, prêmios)
 * Sem TMDB, a busca é feita direto na OMDb (só títulos em inglês).
 */
const IMDB_FIELDS = ['imdbRating', 'imdbVotes', 'metascore', 'rottenTomatoes', 'awards', 'boxOffice'];
const FALLBACK_FIELDS = ['plot', 'poster', 'rated', 'director', 'writer', 'actors', 'runtime', 'year'];

export class MovieService {
  constructor({ tmdb = null, omdb = null }) {
    if (!tmdb && !omdb) throw new Error('Configure TMDB_API_KEY e/ou OMDB_API_KEY.');
    this.tmdb = tmdb;
    this.omdb = omdb;
  }

  /** Fonte usada na busca: 'tmdb' (aceita português) ou 'omdb' (só inglês). */
  get searchSource() {
    return this.tmdb ? 'tmdb' : 'omdb';
  }

  search(query, opts) {
    return this.tmdb ? this.tmdb.search(query, opts) : this.omdb.search(query, opts);
  }

  /** Carrega os detalhes completos de um resultado da busca. */
  async getDetails(result) {
    const movie = result.source === 'omdb' ? await this.omdb.getById(result.id) : await this.tmdb.getDetails(result.id);
    if (!movie) return null;

    if (result.source === 'tmdb' && this.omdb && movie.imdbId) {
      const imdb = await this.omdb.getById(movie.imdbId).catch((err) => {
        console.warn(`OMDb falhou para ${movie.imdbId}: ${err.message}`);
        return null;
      });
      if (imdb) {
        for (const k of IMDB_FIELDS) movie[k] = imdb[k];
        for (const k of FALLBACK_FIELDS) movie[k] ||= imdb[k];
      }
    }

    // Chave usada para detectar posts duplicados
    movie.key = movie.imdbId ?? `tmdb-${movie.tmdbId}`;
    return movie;
  }
}
