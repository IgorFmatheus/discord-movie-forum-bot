import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const DEFAULT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data');
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : DEFAULT_DIR;

/** Armazenamento simples em arquivo JSON (um objeto chave -> valor). */
export class JsonStore {
  #file;
  #data = null;
  #queue = Promise.resolve();

  constructor(fileName, dir = DATA_DIR) {
    this.#file = path.join(dir, fileName);
  }

  async #load() {
    if (this.#data) return this.#data;
    try {
      this.#data = JSON.parse(await readFile(this.#file, 'utf8'));
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      this.#data = {};
    }
    return this.#data;
  }

  async get(key) {
    return (await this.#load())[key];
  }

  /** Atualiza o valor de `key` com `fn(valorAtual)`; retornar undefined apaga a chave. */
  async update(key, fn) {
    const data = await this.#load();
    const next = fn(data[key]);
    if (next === undefined) delete data[key];
    else data[key] = next;
    // Grava em fila para evitar escritas concorrentes no mesmo arquivo
    this.#queue = this.#queue.then(async () => {
      await mkdir(path.dirname(this.#file), { recursive: true });
      await writeFile(this.#file, JSON.stringify(data, null, 2));
    });
    await this.#queue;
    return next;
  }
}

/** Configuração de cada servidor: fórum de filmes, chat de filmes e chat de log. */
export class GuildConfigStore {
  #store;
  constructor(store = new JsonStore('guilds.json')) {
    this.#store = store;
  }

  async get(guildId) {
    return (await this.#store.get(guildId)) ?? {};
  }

  async set(guildId, patch) {
    return this.#store.update(guildId, (current = {}) => {
      const next = { ...current, ...patch };
      for (const [k, v] of Object.entries(next)) if (v === null) delete next[k];
      return next;
    });
  }
}

/** Registro de quais filmes já têm tópico no fórum de cada servidor (anti-duplicata). */
export class PostStore {
  #store;
  constructor(store = new JsonStore('posts.json')) {
    this.#store = store;
  }

  async get(guildId, movieKey) {
    return (await this.#store.get(guildId))?.[movieKey] ?? null;
  }

  async set(guildId, movieKey, entry) {
    await this.#store.update(guildId, (posts = {}) => ({ ...posts, [movieKey]: entry }));
  }

  async delete(guildId, movieKey) {
    await this.#store.update(guildId, (posts = {}) => {
      const { [movieKey]: _, ...rest } = posts;
      return rest;
    });
  }
}
