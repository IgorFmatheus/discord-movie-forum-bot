import type { FetchFn } from '../src/services/providers/HttpJsonClient.js';
import type { TmdbMovieDetails } from '../src/services/providers/TmdbProvider.js';
import type { Movie, SearchResult } from '../src/types/movie.js';

/** Fake fetch that always returns the same body and records the requested URLs. */
export function fakeFetch(body: unknown, status = 200): FetchFn & { calls: URL[] } {
  const calls: URL[] = [];
  const fn = (async (input: string | URL | Request) => {
    calls.push(new URL(input instanceof Request ? input.url : input));
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  }) as FetchFn & { calls: URL[] };
  fn.calls = calls;
  return fn;
}

export const exorcistTmdb: TmdbMovieDetails = {
  id: 9552,
  imdb_id: 'tt0070047',
  title: 'O Exorcista',
  original_title: 'The Exorcist',
  tagline: 'Algo além da compreensão está acontecendo com uma menina.',
  release_date: '1973-12-26',
  runtime: 122,
  genres: [{ name: 'Terror' }],
  overview: 'Uma atriz percebe mudanças na filha...',
  poster_path: '/exorcist.jpg',
  vote_average: 7.7,
  spoken_languages: [{ name: 'English', english_name: 'English' }],
  production_countries: [{ name: 'United States of America' }],
  credits: {
    crew: [
      { job: 'Director', name: 'William Friedkin' },
      { job: 'Screenplay', name: 'William Peter Blatty' },
    ],
    cast: [{ name: 'Ellen Burstyn' }, { name: 'Linda Blair' }],
  },
  release_dates: { results: [{ iso_3166_1: 'BR', release_dates: [{ certification: '18' }] }] },
};

export const exorcistOmdb = {
  Response: 'True',
  imdbID: 'tt0070047',
  Title: 'The Exorcist',
  Year: '1973',
  Genre: 'Horror',
  Plot: 'English plot',
  Awards: 'N/A',
  imdbRating: '8.1',
  imdbVotes: '450,000',
  Metascore: '83',
  Ratings: [{ Source: 'Rotten Tomatoes', Value: '78%' }],
};

export function makeResults(count: number): SearchResult[] {
  return Array.from({ length: count }, (_, i) => ({
    source: 'tmdb' as const,
    id: String(i),
    title: i === 0 ? 'O Exorcista' : `O Exorcista ${i}`,
    originalTitle: 'The Exorcist',
    year: String(1973 + i),
    poster: i % 2 ? `https://image.tmdb.org/t/p/w342/p${i}.jpg` : null,
    overview: 'Uma menina é possuída por uma entidade misteriosa. '.repeat(5),
  }));
}

export function makeMovie(overrides: Partial<Movie> = {}): Movie {
  return {
    key: 'tt0070047',
    tmdbId: '9552',
    tmdbUrl: 'https://www.themoviedb.org/movie/9552',
    imdbId: 'tt0070047',
    imdbUrl: 'https://www.imdb.com/title/tt0070047/',
    title: 'O Exorcista',
    originalTitle: 'The Exorcist',
    tagline: null,
    year: '1973',
    released: null,
    runtime: '2h 02min',
    rated: '18 anos',
    genreList: ['Terror'],
    genres: 'Terror',
    director: 'William Friedkin',
    writer: null,
    actors: 'Ellen Burstyn, Linda Blair',
    plot: 'Sinopse',
    language: null,
    country: null,
    poster: 'https://image.tmdb.org/t/p/w500/exorcist.jpg',
    tmdbRating: '7.7',
    imdbRating: '8.1',
    imdbVotes: '450,000',
    metascore: null,
    rottenTomatoes: null,
    awards: null,
    boxOffice: null,
    ...overrides,
  };
}
