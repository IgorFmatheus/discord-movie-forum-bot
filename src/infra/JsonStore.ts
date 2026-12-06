import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data');

/** Data directory (can be overridden with DATA_DIR). */
export function dataDir(): string {
  return process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : DEFAULT_DIR;
}

/**
 * Key → value store persisted to a JSON file.
 * Writes are queued so the file never gets corrupted.
 */
export class JsonStore<T> {
  private readonly file: string;
  private data: Record<string, T> | null = null;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(fileName: string, dir: string = dataDir()) {
    this.file = path.join(dir, fileName);
  }

  async get(key: string): Promise<T | undefined> {
    return (await this.load())[key];
  }

  /** Updates `key` with `updater(current)`; returning undefined deletes the key. */
  async update(key: string, updater: (current: T | undefined) => T | undefined): Promise<T | undefined> {
    const data = await this.load();
    const next = updater(data[key]);
    if (next === undefined) delete data[key];
    else data[key] = next;
    await this.persist(data);
    return next;
  }

  private async load(): Promise<Record<string, T>> {
    if (this.data) return this.data;
    try {
      this.data = JSON.parse(await readFile(this.file, 'utf8')) as Record<string, T>;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
      this.data = {};
    }
    return this.data;
  }

  private persist(data: Record<string, T>): Promise<void> {
    this.writeQueue = this.writeQueue.then(async () => {
      await mkdir(path.dirname(this.file), { recursive: true });
      await writeFile(this.file, JSON.stringify(data, null, 2));
    });
    return this.writeQueue;
  }
}
