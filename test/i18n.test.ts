import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AppConfig } from '../src/config/AppConfig.js';
import { JsonStore } from '../src/infra/JsonStore.js';
import { DEFAULT_LOCALE, LOCALES, isLocale, messages } from '../src/i18n/index.js';
import { GuildSettingsRepository } from '../src/repositories/GuildSettingsRepository.js';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** Every leaf of a messages object, as "a.b.c" paths, to compare languages. */
function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k)).sort();
}

test('every language defines the same messages', () => {
  const [first, ...others] = LOCALES;
  for (const locale of others) assert.deepEqual(keys(messages(locale)), keys(messages(first)), locale);
});

test('isLocale accepts only supported languages', () => {
  assert.ok(isLocale('en'));
  assert.ok(isLocale('pt-BR'));
  assert.ok(!isLocale('es'));
});

test('guilds without a language use the default one', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'movie-forum-bot-i18n-'));
  try {
    const repo = new GuildSettingsRepository(new JsonStore('guilds.json', dir), 'en');
    assert.equal(await repo.getLocale('g1'), 'en');
    await repo.set('g1', 'locale', 'pt-BR');
    assert.equal(await repo.getLocale('g1'), 'pt-BR');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('DEFAULT_LOCALE env var is validated', () => {
  const env = { DISCORD_TOKEN: 't', DISCORD_CLIENT_ID: 'c', TMDB_API_KEY: 'k' };
  assert.equal(AppConfig.fromEnv(env).defaultLocale, DEFAULT_LOCALE);
  assert.equal(AppConfig.fromEnv({ ...env, DEFAULT_LOCALE: 'en' }).defaultLocale, 'en');
  assert.throws(() => AppConfig.fromEnv({ ...env, DEFAULT_LOCALE: 'fr' }), /DEFAULT_LOCALE/);
});
