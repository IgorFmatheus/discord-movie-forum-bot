import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TmdbClient, normalizeTmdb } from '../src/services/tmdb.js';
import { MovieService } from '../src/services/movies.js';
import { OmdbClient } from '../src/services/omdb.js';
import { buildPost } from '../src/services/template.js';

const details = {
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
    crew: [{ job: 'Director', name: 'William Friedkin' }, { job: 'Screenplay', name: 'William Peter Blatty' }],
    cast: [{ name: 'Ellen Burstyn' }, { name: 'Linda Blair' }],
  },
  release_dates: { results: [{ iso_3166_1: 'BR', release_dates: [{ certification: '18' }] }] },
};

test('normalizeTmdb monta os campos em português', () => {
  const m = normalizeTmdb(details);
  assert.equal(m.title, 'O Exorcista');
  assert.equal(m.originalTitle, 'The Exorcist');
  assert.equal(m.year, '1973');
  assert.equal(m.released, '26/12/1973');
  assert.equal(m.runtime, '2h 02min');
  assert.equal(m.rated, '18 anos');
  assert.equal(m.director, 'William Friedkin');
  assert.equal(m.imdbUrl, 'https://www.imdb.com/title/tt0070047/');
  assert.equal(m.poster, 'https://image.tmdb.org/t/p/w500/exorcist.jpg');
});

test('busca no TMDB envia o título em português e devolve capa e ano', async () => {
  let calledUrl;
  const tmdb = new TmdbClient('key', {
    fetchImpl: async (url) => {
      calledUrl = url;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          results: [
            { id: 9552, title: 'O Exorcista', original_title: 'The Exorcist', release_date: '1973-12-26', poster_path: '/a.jpg' },
            { id: 2, title: 'O Exorcista: O Devoto', original_title: 'The Exorcist: Believer', release_date: '2023-10-05', poster_path: null },
          ],
        }),
      };
    },
  });
  const results = await tmdb.search('o exorcista');
  assert.equal(calledUrl.searchParams.get('query'), 'o exorcista');
  assert.equal(calledUrl.searchParams.get('language'), 'pt-BR');
  assert.deepEqual(results.map((r) => `${r.title} (${r.year})`), ['O Exorcista (1973)', 'O Exorcista: O Devoto (2023)']);
  assert.equal(results[0].poster, 'https://image.tmdb.org/t/p/w342/a.jpg');
  assert.equal(results[1].poster, null);
});

test('MovieService completa os dados do TMDB com as notas do IMDb', async () => {
  const tmdb = new TmdbClient('key', { fetchImpl: async () => ({ ok: true, status: 200, json: async () => details }) });
  const omdb = new OmdbClient('key', {
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ Response: 'True', imdbID: 'tt0070047', Title: 'The Exorcist', imdbRating: '8.1', imdbVotes: '450,000', Metascore: '83', Plot: 'English plot' }),
    }),
  });
  const movie = await new MovieService({ tmdb, omdb }).getDetails({ source: 'tmdb', id: '9552' });
  assert.equal(movie.imdbRating, '8.1');
  assert.equal(movie.plot, 'Uma atriz percebe mudanças na filha...'); // mantém a sinopse em pt-BR
  assert.equal(movie.key, 'tt0070047');

  const { name, content } = await buildPost(movie);
  assert.equal(name, 'O Exorcista (1973)');
  assert.match(content, /\*The Exorcist\*/);
  assert.match(content, /IMDb: \*\*8\.1\/10\*\*/);
});
