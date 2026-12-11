import { JsonStore } from '../infra/JsonStore.js';
import { DEFAULT_LOCALE, type Locale } from '../i18n/index.js';
import type { GuildSettingKey, GuildSettings } from '../types/guild.js';

/** Settings configured per guild (data/guilds.json). */
export class GuildSettingsRepository {
  constructor(
    private readonly store: JsonStore<GuildSettings> = new JsonStore('guilds.json'),
    /** Language for guilds that have not chosen one. */
    readonly defaultLocale: Locale = DEFAULT_LOCALE,
  ) {}

  async get(guildId: string): Promise<GuildSettings> {
    return (await this.store.get(guildId)) ?? {};
  }

  /** The guild's language, falling back to the default. */
  localeOf(settings: GuildSettings): Locale {
    return settings.locale ?? this.defaultLocale;
  }

  async getLocale(guildId: string): Promise<Locale> {
    return this.localeOf(await this.get(guildId));
  }

  /** Sets (or clears, with `null`) one of the guild's settings. */
  async set<K extends GuildSettingKey>(guildId: string, key: K, value: GuildSettings[K] | null): Promise<GuildSettings> {
    const next = await this.store.update(guildId, (current = {}) => {
      const settings: GuildSettings = { ...current };
      if (value) settings[key] = value;
      else delete settings[key];
      return settings;
    });
    return next ?? {};
  }
}
