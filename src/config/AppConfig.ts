import 'dotenv/config';
import { DEFAULT_LOCALE, LOCALES, isLocale, type Locale } from '../i18n/index.js';

/** Process configuration, read from environment variables (.env). */
export class AppConfig {
  private constructor(
    readonly token: string,
    readonly clientId: string,
    readonly devGuildId: string | null,
    readonly tmdbApiKey: string | null,
    readonly omdbApiKey: string | null,
    /** Registers the slash commands every time the bot starts (handy in Docker). */
    readonly registerCommandsOnStart: boolean,
    /** Language of guilds that have not chosen one in /setup. */
    readonly defaultLocale: Locale,
  ) {}

  /** Full configuration, to run the bot. */
  static fromEnv(env: NodeJS.ProcessEnv = process.env): AppConfig {
    const config = new AppConfig(
      AppConfig.required(env, 'DISCORD_TOKEN'),
      AppConfig.required(env, 'DISCORD_CLIENT_ID'),
      AppConfig.optional(env, 'DISCORD_GUILD_ID'),
      AppConfig.optional(env, 'TMDB_API_KEY'),
      AppConfig.optional(env, 'OMDB_API_KEY'),
      AppConfig.optional(env, 'REGISTER_COMMANDS_ON_START')?.toLowerCase() === 'true',
      AppConfig.locale(env, 'DEFAULT_LOCALE'),
    );
    if (!config.tmdbApiKey && !config.omdbApiKey) {
      throw new Error('Set TMDB_API_KEY and/or OMDB_API_KEY in .env (see .env.example).');
    }
    return config;
  }

  /** Only what is needed to register the commands. */
  static forDeploy(env: NodeJS.ProcessEnv = process.env): Pick<AppConfig, 'token' | 'clientId' | 'devGuildId'> {
    return {
      token: AppConfig.required(env, 'DISCORD_TOKEN'),
      clientId: AppConfig.required(env, 'DISCORD_CLIENT_ID'),
      devGuildId: AppConfig.optional(env, 'DISCORD_GUILD_ID'),
    };
  }

  /** Warnings about features limited by the current configuration. */
  get warnings(): string[] {
    const list: string[] = [];
    if (!this.tmdbApiKey) list.push('TMDB_API_KEY not set: search will only work with English titles.');
    if (!this.omdbApiKey) list.push('OMDB_API_KEY not set: posts will not include IMDb ratings.');
    return list;
  }

  private static optional(env: NodeJS.ProcessEnv, name: string): string | null {
    return env[name]?.trim() || null;
  }

  private static locale(env: NodeJS.ProcessEnv, name: string): Locale {
    const value = AppConfig.optional(env, name);
    if (value === null) return DEFAULT_LOCALE;
    if (!isLocale(value)) throw new Error(`${name} must be one of: ${LOCALES.join(', ')} (got "${value}").`);
    return value;
  }

  private static required(env: NodeJS.ProcessEnv, name: string): string {
    const value = AppConfig.optional(env, name);
    if (!value) throw new Error(`Environment variable ${name} is not set (see .env.example).`);
    return value;
  }
}
