import { test } from 'node:test';
import assert from 'node:assert/strict';
import { render, truncate, buildPost, MAX_MESSAGE_LENGTH } from '../src/services/template.js';

test('substitui placeholders', () => {
  assert.equal(render('{{title}} ({{year}})', { title: 'Duna', year: '2021' }), 'Duna (2021)');
});

test('remove linhas cujos campos estão todos vazios ou N/A', () => {
  const tpl = 'A: {{a}}\nB: {{b}}\nC: {{c}}\nfixo';
  assert.equal(render(tpl, { a: '1', b: 'N/A' }), 'A: 1\nfixo');
});

test('mantém a linha se algum campo existir e usa — nos vazios', () => {
  assert.equal(render('{{a}} / {{b}}', { a: 'x', b: 'N/A' }), 'x / —');
});

test('truncate respeita o limite', () => {
  assert.equal(truncate('abcdef', 4), 'abc…');
  assert.equal(truncate('abc', 4), 'abc');
});

test('buildPost usa os modelos da pasta templates/', async () => {
  const movie = {
    title: 'Interestelar', year: '2014', plot: 'x'.repeat(5000), genres: 'Aventura, Drama',
    imdbRating: '8.7', imdbUrl: 'https://www.imdb.com/title/tt0816692/', awards: 'N/A',
  };
  const { name, content } = await buildPost(movie);
  assert.equal(name, 'Interestelar (2014)');
  assert.ok(content.length <= MAX_MESSAGE_LENGTH);
  assert.ok(content.includes('Aventura, Drama'));
  assert.ok(!content.includes('Prêmios'));
});
