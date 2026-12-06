import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { JsonStore } from '../src/infra/JsonStore.js';
import { GuildSettingsRepository } from '../src/repositories/GuildSettingsRepository.js';
import { PostRepository } from '../src/repositories/PostRepository.js';

const dir = await mkdtemp(path.join(tmpdir(), 'cine-bot-test-'));
after(() => rm(dir, { recursive: true, force: true }));

test('GuildSettingsRepository sets and clears channels per guild', async () => {
  const repo = new GuildSettingsRepository(new JsonStore('guilds.json', dir));
  await repo.setChannel('g1', 'forumChannelId', '111');
  await repo.setChannel('g1', 'logChannelId', '222');
  await repo.setChannel('g1', 'logChannelId', null);

  assert.deepEqual(await repo.get('g1'), { forumChannelId: '111' });
  assert.deepEqual(await repo.get('outro'), {});

  // Persisted to disk
  const saved = JSON.parse(await readFile(path.join(dir, 'guilds.json'), 'utf8'));
  assert.deepEqual(saved, { g1: { forumChannelId: '111' } });
});

test('PostRepository keeps posts per guild', async () => {
  const repo = new PostRepository(new JsonStore('posts.json', dir));
  const record = { threadId: 't1', title: 'O Exorcista', year: '1973', createdBy: 'u', createdAt: 'now' };
  await repo.save('g1', 'tt0070047', record);

  assert.deepEqual(await repo.find('g1', 'tt0070047'), record);
  assert.equal(await repo.find('g2', 'tt0070047'), null);

  await repo.remove('g1', 'tt0070047');
  assert.equal(await repo.find('g1', 'tt0070047'), null);
});
