import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OmdbClient, extractImdbId } from '../src/services/omdb.js';
import { pickTags } from '../src/services/forum.js';

const sample = {
  Response: 'True', imdbID: 'tt0816692', Title: 'Interstellar', Year: '2014', Rated: 'PG-13',
  Runtime: '169 min', Genre: 'Adventure, Drama, Sci-Fi', Director: 'Christopher Nolan',
  Plot: 'A team of explorers...', Poster: 'https://example.com/p.jpg', imdbRating: '8.7',
  imdbVotes: '2,000,000', Metascore: '74',
  Ratings: [{ Source: 'Rotten Tomatoes', Value: '73%' }],
};

const fakeFetch = (body) => async () => ({ ok: true, json: async () => body });

test('extractImdbId aceita ID ou URL', () => {
  assert.equal(extractImdbId('tt0816692'), 'tt0816692');
  assert.equal(extractImdbId('https://www.imdb.com/title/tt0816692/?ref_=x'), 'tt0816692');
  assert.equal(extractImdbId('Interestelar'), null);
});

test('getById normaliza e traduz gêneros', async () => {
  const omdb = new OmdbClient('k', { fetchImpl: fakeFetch(sample) });
  const m = await omdb.getById('tt0816692');
  assert.equal(m.genres, 'Aventura, Drama, Ficção Científica');
  assert.equal(m.rottenTomatoes, '73%');
  assert.equal(m.imdbUrl, 'https://www.imdb.com/title/tt0816692/');
});

test('search retorna lista vazia quando não encontra', async () => {
  const omdb = new OmdbClient('k', { fetchImpl: fakeFetch({ Response: 'False', Error: 'Movie not found!' }) });
  assert.deepEqual(await omdb.search('xyz'), []);
});

test('pickTags casa gêneros com tags sem considerar acento/caixa', () => {
  const tags = [{ id: '1', name: 'acao' }, { id: '2', name: 'Drama' }, { id: '3', name: 'Terror' }];
  assert.deepEqual(pickTags(tags, ['Ação', 'Drama']), ['1', '2']);
});
