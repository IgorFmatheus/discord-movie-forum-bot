import { JsonStore } from '../infra/JsonStore.js';
import type { GuildSettingKey, GuildSettings } from '../types/guild.js';

/** Channels configured per guild (data/guilds.json). */
export class GuildSettingsRepository {
  constructor(private readonly store: JsonStore<GuildSettings> = new JsonStore('guilds.json')) {}

  async get(guildId: string): Promise<GuildSettings> {
    return (await this.store.get(guildId)) ?? {};
  }

  /** Sets (or clears, with `null`) one of the guild's channels. */
  async setChannel(guildId: string, key: GuildSettingKey, channelId: string | null): Promise<GuildSettings> {
    const next = await this.store.update(guildId, (current = {}) => {
      const settings: GuildSettings = { ...current };
      if (channelId) settings[key] = channelId;
      else delete settings[key];
      return settings;
    });
    return next ?? {};
  }
}
