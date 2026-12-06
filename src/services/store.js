import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/posts.json');

/**
 * Registro simples (arquivo JSON) de quais filmes já têm post no fórum,
 * para evitar tópicos duplicados. Mapeia imdbId -> { threadId, createdAt }.
 */
export class PostStore {
  #data = null;

  async #load() {
    if (this.#data) return this.#data;
    try {
      this.#data = JSON.parse(await readFile(FILE, 'utf8'));
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      this.#data = {};
    }
    return this.#data;
  }

  async get(imdbId) {
    return (await this.#load())[imdbId] ?? null;
  }

  async set(imdbId, entry) {
    const data = await this.#load();
    data[imdbId] = entry;
    await mkdir(path.dirname(FILE), { recursive: true });
    await writeFile(FILE, JSON.stringify(data, null, 2));
  }

  async delete(imdbId) {
    const data = await this.#load();
    delete data[imdbId];
    await writeFile(FILE, JSON.stringify(data, null, 2));
  }
}
