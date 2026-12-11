import assert from 'node:assert/strict';
import { test } from 'node:test';
import { messages } from '../src/i18n/index.js';
import { MovieService } from '../src/services/MovieService.js';
import { HttpError } from '../src/services/providers/HttpJsonClient.js';
import { OmdbProvider } from '../src/services/providers/OmdbProvider.js';
import { TmdbProvider } from '../src/services/providers/TmdbProvider.js';
import { exorcistOmdb, exorcistTmdb, fakeFetch } from './fixtures.js';

test('TmdbProvider.toMovie maps fields in Portuguese', () => {
  const m = TmdbProvider.toMovie(exorcistTmdb, messages('pt-BR').format);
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
  const results = await new TmdbProvider('key', { fetchImpl }).search('o exorcista', { year: 1973, locale: 'pt-BR' });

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
  const m = await omdb.getDetails('tt0070047', { locale: 'pt-BR' });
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

test('TmdbProvider formats dates and age rating for English', () => {
  const withUs = {
    ...exorcistTmdb,
    release_dates: { results: [...exorcistTmdb.release_dates!.results!, { iso_3166_1: 'US', release_dates: [{ certification: 'R' }] }] },
  };
  const m = TmdbProvider.toMovie(withUs, messages('en').format);
  assert.equal(m.released, 'Dec 26, 1973');
  assert.equal(m.rated, 'R');
});

test('TmdbProvider.search asks TMDB for the locale language and region', async () => {
  const fetchImpl = fakeFetch({ results: [] });
  await new TmdbProvider('key', { fetchImpl }).search('the exorcist', { locale: 'en' });
  const url = fetchImpl.calls[0]!;
  assert.equal(url.searchParams.get('language'), 'en-US');
  assert.equal(url.searchParams.get('region'), 'US');
});

test('OmdbProvider keeps English genres for English and caches one request per movie', async () => {
  const fetchImpl = fakeFetch({ ...exorcistOmdb, Genre: 'Horror, Sci-Fi' });
  const omdb = new OmdbProvider('key', { fetchImpl });
  assert.equal((await omdb.getDetails('tt0070047', { locale: 'en' }))?.genres, 'Horror, Sci-Fi');
  assert.equal((await omdb.getDetails('tt0070047', { locale: 'pt-BR' }))?.genres, 'Terror, Ficção científica');
  assert.equal(fetchImpl.calls.length, 1);
});
