import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ChannelType } from 'discord.js';
import { CustomId } from '../src/core/CustomId.js';
import { messages } from '../src/i18n/index.js';
import { ForumPublisher } from '../src/services/ForumPublisher.js';
import { SessionManager } from '../src/services/SessionManager.js';
import type { MovieSearchState } from '../src/types/session.js';
import { CHANNEL_SLOTS } from '../src/ui/SetupPanelView.js';
import type { ComponentsV2Message } from '../src/ui/components.js';
import { MovieSearchView } from '../src/ui/MovieSearchView.js';
import { makeMovie, makeResults } from './fixtures.js';

/** Discord's component limit per Components V2 message. */
const MAX_COMPONENTS = 40;

type Json = { components?: Json[]; accessory?: unknown; disabled?: boolean };

function countComponents(list: Json[]): number {
  return list.reduce((n, c) => n + 1 + (c.accessory ? 1 : 0) + (c.components ? countComponents(c.components) : 0), 0);
}

const toJson = (message: ComponentsV2Message): Json[] => message.components.map((c) => c.toJSON() as Json);

const view = new MovieSearchView('movie');
const sessions = new SessionManager<MovieSearchState>();
const newSession = (count: number, page = 0) =>
  sessions.create({ userId: 'u', guildId: 'g', locale: 'pt-BR', query: 'o exorcista', results: makeResults(count), page });

const pt = messages('pt-BR');
const en = messages('en');

test('results: one pick button per movie, posters and pagination', () => {
  const session = newSession(12);
  const json = toJson(view.results(session, pt));
  const text = JSON.stringify(json);

  assert.ok(countComponents(json) <= MAX_COMPONENTS, `exceeds ${MAX_COMPONENTS} components`);
  assert.equal(text.match(new RegExp(`movie:pick:${session.id}:\\d+`, 'g'))?.length, MovieSearchView.PAGE_SIZE);
  assert.match(text, /O Exorcista \(1973\)/);
  assert.match(text, /p1\.jpg/);

  const nav = json.at(-1)!.components!;
  assert.equal(nav[0]!.disabled, true); // "previous" disabled on the first page
  assert.equal(nav[2]!.disabled, false);
});

test('results: last page only shows the remaining items', () => {
  const text = JSON.stringify(toJson(view.results(newSession(12, 2), pt)));
  assert.equal(text.match(/movie:pick:/g)?.length, 2);
});

test('preview: publish button or duplicate warning', () => {
  const session = newSession(3);
  const movie = makeMovie();

  assert.match(JSON.stringify(toJson(view.preview(session, movie, pt))), new RegExp(`movie:publish:${session.id}`));

  const dup = JSON.stringify(toJson(view.preview(session, movie, pt, { existingUrl: 'https://discord.com/channels/1/2' })));
  assert.doesNotMatch(dup, /movie:publish|movie:force/);
  assert.match(dup, /Ver tópico/);

  const forced = JSON.stringify(toJson(view.preview(session, movie, pt, { existingUrl: 'https://discord.com/channels/1/2', canForce: true })));
  assert.match(forced, /movie:force/);
});

test('CustomId builds and parses', () => {
  const id = CustomId.parse(CustomId.build('movie', 'pick', 'abc', 3));
  assert.equal(id.prefix, 'movie');
  assert.equal(id.action, 'pick');
  assert.equal(id.arg(0), 'abc');
  assert.equal(id.arg(1), '3');
});

test('SessionManager expires sessions', () => {
  const short = new SessionManager<{ v: number }>(-1);
  const s = short.create({ v: 1 });
  assert.equal(short.get(s.id), null);
});

test('pickTags matches genres to tags ignoring accents and case', () => {
  const tags = [
    { id: '1', name: 'acao' },
    { id: '2', name: 'Drama' },
    { id: '3', name: 'Terror' },
  ];
  assert.deepEqual(ForumPublisher.pickTags(tags, ['Ação', 'Drama']), ['1', '2']);
});

test('forum slot only accepts forum channels', () => {
  assert.deepEqual(CHANNEL_SLOTS.find((s) => s.id === 'forum')?.channelTypes, [ChannelType.GuildForum]);
});

test('views follow the language: English labels and buttons', () => {
  const session = newSession(3);
  const results = JSON.stringify(toJson(view.results(session, en)));
  assert.match(results, /Results for/);
  assert.match(results, /"label":"Pick"/);

  const preview = JSON.stringify(toJson(view.preview(session, makeMovie(), en)));
  assert.match(preview, /\*\*Director:\*\*/);
  assert.match(preview, /Publish to the forum/);
  assert.doesNotMatch(preview, /Direção|Publicar/);
});
