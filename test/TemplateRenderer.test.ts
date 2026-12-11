import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TemplateRenderer } from '../src/services/TemplateRenderer.js';
import { truncate } from '../src/utils/text.js';
import { makeMovie } from './fixtures.js';

const renderer = new TemplateRenderer();

test('replaces placeholders', () => {
  assert.equal(renderer.render('{{title}} ({{year}})', { title: 'Duna', year: '2021' }), 'Duna (2021)');
});

test('drops lines whose fields are all empty or N/A', () => {
  assert.equal(renderer.render('A: {{a}}\nB: {{b}}\nC: {{c}}\nfixo', { a: '1', b: 'N/A' }), 'A: 1\nfixo');
});

test('keeps the line if any field exists and uses — for empty ones', () => {
  assert.equal(renderer.render('{{a}} / {{b}}', { a: 'x', b: null }), 'x / —');
});

test('truncate respects the limit', () => {
  assert.equal(truncate('abcdef', 4), 'abc…');
  assert.equal(truncate('abc', 4), 'abc');
});

test('buildPost uses templates/ and only shortens the plot', async () => {
  const movie = makeMovie({ plot: 'x'.repeat(5000), genres: 'Terror, Mistério', awards: null });
  const { name, content } = await renderer.buildPost(movie, 'pt-BR');

  assert.equal(name, 'O Exorcista (1973)');
  assert.ok(content.length <= TemplateRenderer.MAX_MESSAGE_LENGTH);
  assert.match(content, /Terror, Mistério/);
  assert.match(content, /IMDb: \*\*8\.1\/10\*\*/);
  assert.match(content, /\*The Exorcist\*/);
  assert.doesNotMatch(content, /Prêmios/);
});

test('buildPost uses the template of the locale', async () => {
  const pt = await renderer.buildPost(makeMovie(), 'pt-BR');
  const en = await renderer.buildPost(makeMovie(), 'en');
  assert.match(pt.content, /\*\*Direção:\*\* William Friedkin/);
  assert.match(en.content, /\*\*Director:\*\* William Friedkin/);
  assert.match(en.content, /\(450,000 votes\)/);
});
