import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MovieService } from '../src/services/MovieService.js';
import { HttpError } from '../src/services/providers/HttpJsonClient.js';
import { OmdbProvider } from '../src/services/providers/OmdbProvider.js';
import { TmdbProvider } from '../src/services/providers/TmdbProvider.js';
import { exorcistOmdb, exorcistTmdb, fakeFetch } from './fixtures.js';

test('TmdbProvider.toMovie maps fields in Portuguese', () => {
  const m = new TmdbProvider('key').toMovie(exorcistTmdb);
  assert.equal(m.title, 'O Exorcista');
  assert.equal(m.originalTitle, 'The Exorcist');
  assert.equal(m.released, '26/12/1973');
  assert.equal(m.runtime, '2h 02min');
  assert.equal(m.rated, '18 anos');
  assert.equal(m.director, 'William Friedkin');
  assert.equal(m.key, 'tt0070047');
  assert.equal(m.poster, 'https://image.tmdb.org/t/p/w500/exorcist.jpg');
});

test('TmdbProvider.search sends the Portuguese title and returns poster and year', async () => {
  const fetchImpl = fakeFetch({
    results: [
      { id: 9552, title: 'O Exorcista', original_title: 'The Exorcist', release_date: '1973-12-26', poster_path: '/a.jpg' },
      { id: 2, title: 'O Exorcista: O Devoto', original_title: 'The Exorcist: Believer', release_date: '2023-10-05', poster_path: null },
    ],
  });
  const results = await new TmdbProvider('key', { fetchImpl }).search('o exorcista', { year: 1973 });

  const url = fetchImpl.calls[0]!;
  assert.equal(url.searchParams.get('query'), 'o exorcista');
  assert.equal(url.searchParams.get('language'), 'pt-BR');
  assert.equal(url.searchParams.get('year'), '1973');
  assert.deepEqual(results.map((r) => `${r.title} (${r.year})`), ['O Exorcista (1973)', 'O Exorcista: O Devoto (2023)']);
  assert.equal(results[0]!.poster, 'https://image.tmdb.org/t/p/w342/a.jpg');
  assert.equal(results[1]!.poster, null);
});

test('TmdbProvider uses Bearer auth for Read Access Tokens', async () => {
  let auth: string | null = null;
  const fetchImpl = (async (_url: URL, init?: RequestInit) => {
    auth = new Headers(init?.headers).get('authorization');
    return new Response(JSON.stringify({ results: [] }));
  }) as typeof fetch;
  await new TmdbProvider('eyJhbGciOi.token', { fetchImpl }).search('x');
  assert.equal(auth, 'Bearer eyJhbGciOi.token');
});

test('HTTP errors become HttpError', async () => {
  const tmdb = new TmdbProvider('key', { fetchImpl: fakeFetch({}, 401) });
  await assert.rejects(tmdb.search('x'), HttpError);
});

test('OmdbProvider converts "N/A" to null and translates genres', async () => {
  const omdb = new OmdbProvider('key', { fetchImpl: fakeFetch({ ...exorcistOmdb, Genre: 'Horror, Sci-Fi' }) });
  const m = await omdb.getDetails('tt0070047');
  assert.equal(m?.awards, null);
  assert.equal(m?.genres, 'Terror, Ficção científica');
  assert.equal(m?.rottenTomatoes, '78%');
});

test('OmdbProvider: "Movie not found" becomes an empty list', async () => {
  const omdb = new OmdbProvider('key', { fetchImpl: fakeFetch({ Response: 'False', Error: 'Movie not found!' }) });
  assert.deepEqual(await omdb.search('xyz'), []);
});

test('OmdbProvider.extractImdbId accepts an ID or a URL', () => {
  assert.equal(OmdbProvider.extractImdbId('https://www.imdb.com/title/tt0070047/?ref_=x'), 'tt0070047');
  assert.equal(OmdbProvider.extractImdbId('O Exorcista'), null);
});

test('MovieService enriches TMDB data with IMDb ratings', async () => {
  const service = new MovieService({
    searchProvider: new TmdbProvider('key', { fetchImpl: fakeFetch(exorcistTmdb) }),
    imdbProvider: new OmdbProvider('key', { fetchImpl: fakeFetch(exorcistOmdb) }),
  });
  const movie = await service.getDetails({ source: 'tmdb', id: '9552', title: '', originalTitle: null, year: '', poster: null, overview: null });

  assert.equal(movie?.imdbRating, '8.1');
  assert.equal(movie?.metascore, '83');
  assert.equal(movie?.plot, 'Uma atriz percebe mudanças na filha...'); // keeps the pt-BR plot
  assert.ok(service.supportsLocalizedSearch);
});

test('MovieService still works when OMDb fails', async () => {
  const service = new MovieService({
    searchProvider: new TmdbProvider('key', { fetchImpl: fakeFetch(exorcistTmdb) }),
    imdbProvider: new OmdbProvider('key', { fetchImpl: fakeFetch({}, 500) }),
  });
  const movie = await service.getDetails({ source: 'tmdb', id: '9552', title: '', originalTitle: null, year: '', poster: null, overview: null });
  assert.equal(movie?.title, 'O Exorcista');
  assert.equal(movie?.imdbRating, null);
});
