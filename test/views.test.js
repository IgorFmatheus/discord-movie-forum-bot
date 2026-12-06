import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previewView, resultsView, PAGE_SIZE } from '../src/ui/views.js';

const MAX_COMPONENTS = 40; // limite do Discord por mensagem com Components V2

function countComponents(list) {
  return list.reduce((n, c) => {
    let total = n + 1;
    if (c.components) total += countComponents(c.components);
    if (c.accessory) total += 1;
    return total;
  }, 0);
}

const results = Array.from({ length: 12 }, (_, i) => ({
  source: 'tmdb',
  id: String(i),
  title: i === 0 ? 'O Exorcista' : `O Exorcista ${i}`,
  originalTitle: 'The Exorcist',
  year: String(1973 + i),
  poster: i % 2 ? `https://image.tmdb.org/t/p/w342/p${i}.jpg` : null,
  overview: 'Uma menina é possuída por uma entidade misteriosa. '.repeat(5),
}));

test('resultados: um botão "Escolher" por filme e paginação', () => {
  const session = { id: 'abc', query: 'o exorcista', results, page: 0 };
  const json = resultsView(session).components.map((c) => c.toJSON());

  assert.ok(countComponents(json) <= MAX_COMPONENTS, `excede ${MAX_COMPONENTS} componentes`);
  const ids = JSON.stringify(json).match(/filme:pick:abc:\d+/g);
  assert.equal(ids.length, PAGE_SIZE);
  assert.match(JSON.stringify(json), /O Exorcista \(1973\)/);
  assert.match(JSON.stringify(json), /p1\.jpg/); // capa na miniatura

  const nav = json.at(-1).components;
  assert.equal(nav[0].disabled, true); // "Anterior" desabilitado na 1ª página
  assert.equal(nav[2].disabled, false);
});

test('resultados: última página só com os itens restantes', () => {
  const session = { id: 'abc', query: 'x', results, page: 2 };
  const json = JSON.stringify(resultsView(session).components.map((c) => c.toJSON()));
  assert.equal(json.match(/filme:pick:/g).length, 2);
});

test('prévia: botão publicar ou aviso de duplicata', () => {
  const session = { id: 's1', results };
  const movie = { title: 'O Exorcista', year: '1973', genres: 'Terror', imdbRating: '8.1', imdbVotes: '450,000', poster: 'https://x/p.jpg', plot: 'Sinopse' };

  const fresh = JSON.stringify(previewView(session, movie).components.map((c) => c.toJSON()));
  assert.match(fresh, /filme:publish:s1/);

  const dup = JSON.stringify(
    previewView(session, movie, { existing: { url: 'https://discord.com/channels/1/2' }, canForce: false }).components.map((c) => c.toJSON()),
  );
  assert.doesNotMatch(dup, /filme:publish|filme:force/);
  assert.match(dup, /Ver tópico/);
});
