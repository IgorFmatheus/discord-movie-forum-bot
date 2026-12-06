import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const TEMPLATES_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../templates');

// Limites do Discord
export const MAX_MESSAGE_LENGTH = 2000;
export const MAX_THREAD_NAME_LENGTH = 100;

const PLACEHOLDER = /\{\{\s*(\w+)\s*\}\}/g;

function isEmpty(value) {
  return value === undefined || value === null || value === '' || value === 'N/A';
}

/**
 * Substitui {{campo}} pelos valores de `data`.
 * Linhas cujos placeholders estejam TODOS vazios (ou "N/A") são removidas,
 * assim o post não fica com campos "N/A" soltos.
 */
export function render(template, data) {
  const lines = template.replace(/\r\n/g, '\n').split('\n');
  const out = [];

  for (const line of lines) {
    const keys = [...line.matchAll(PLACEHOLDER)].map((m) => m[1]);
    if (keys.length > 0 && keys.every((k) => isEmpty(data[k]))) continue;
    out.push(line.replace(PLACEHOLDER, (_, k) => (isEmpty(data[k]) ? '—' : String(data[k]))));
  }

  // Remove linhas em branco duplicadas que sobram após remover campos
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function truncate(text, max) {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}

async function loadTemplate(name) {
  return readFile(path.join(TEMPLATES_DIR, name), 'utf8');
}

/** Gera o título do tópico e o conteúdo da primeira mensagem do post. */
export async function buildPost(movie) {
  const [titleTpl, bodyTpl] = await Promise.all([loadTemplate('title.txt'), loadTemplate('post.md')]);
  let content = render(bodyTpl, movie);
  // Se passar do limite, encurta a sinopse (campo mais longo) para que os
  // outros campos do modelo continuem aparecendo.
  const excess = content.length - MAX_MESSAGE_LENGTH;
  if (excess > 0 && movie.plot) {
    const plot = truncate(movie.plot, Math.max(movie.plot.length - excess, 50));
    content = render(bodyTpl, { ...movie, plot });
  }
  return {
    name: truncate(render(titleTpl, movie), MAX_THREAD_NAME_LENGTH),
    content: truncate(content, MAX_MESSAGE_LENGTH),
  };
}
