import { JsonStore } from '../infra/JsonStore.js';
import type { GuildSettingKey, GuildSettings } from '../types/guild.js';

/** Settings configured per guild (data/guilds.json). */
export class GuildSettingsRepository {
  constructor(private readonly store: JsonStore<GuildSettings> = new JsonStore('guilds.json')) {}

  async get(guildId: string): Promise<GuildSettings> {
    return (await this.store.get(guildId)) ?? {};
  }

  /** Sets (or clears, with `null`) one of the guild's settings. */
  async set(guildId: string, key: GuildSettingKey, value: string | null): Promise<GuildSettings> {
    const next = await this.store.update(guildId, (current = {}) => {
      const settings: GuildSettings = { ...current };
      if (value) settings[key] = value;
      else delete settings[key];
      return settings;
    });
    return next ?? {};
  }
}
