import { JsonStore } from '../infra/JsonStore.js';
import type { PostRecord } from '../types/guild.js';

type GuildPosts = Record<string, PostRecord>;

/** Movies already published in each guild, to avoid duplicates (data/posts.json). */
export class PostRepository {
  constructor(private readonly store: JsonStore<GuildPosts> = new JsonStore('posts.json')) {}

  async find(guildId: string, movieKey: string): Promise<PostRecord | null> {
    return (await this.store.get(guildId))?.[movieKey] ?? null;
  }

  async save(guildId: string, movieKey: string, record: PostRecord): Promise<void> {
    await this.store.update(guildId, (posts = {}) => ({ ...posts, [movieKey]: record }));
  }

  async remove(guildId: string, movieKey: string): Promise<void> {
    await this.store.update(guildId, (posts = {}) => {
      const { [movieKey]: _removed, ...rest } = posts;
      return rest;
    });
  }
}
