/**
 * Entry point: wires the dependencies (composition root) and starts the bot.
 */
import { MovieCommand } from './commands/MovieCommand.js';
import { registerCommands } from './commands/registerCommands.js';
import { SetupCommand } from './commands/SetupCommand.js';
import { AppConfig } from './config/AppConfig.js';
import { MovieForumBot } from './core/MovieForumBot.js';
import { JsonStore } from './infra/JsonStore.js';
import { GuildSettingsRepository } from './repositories/GuildSettingsRepository.js';
import { PostRepository } from './repositories/PostRepository.js';
import { ForumPublisher } from './services/ForumPublisher.js';
import { GuildLogger } from './services/GuildLogger.js';
import { MovieService } from './services/MovieService.js';
import { OmdbProvider } from './services/providers/OmdbProvider.js';
import { TmdbProvider } from './services/providers/TmdbProvider.js';
import { SessionManager } from './services/SessionManager.js';
import { TemplateRenderer } from './services/TemplateRenderer.js';
import type { MovieSearchState } from './types/session.js';

const config = AppConfig.fromEnv();
for (const warning of config.warnings) console.warn(`Warning: ${warning}`);

const bot = new MovieForumBot();

const settings = new GuildSettingsRepository(new JsonStore('guilds.json'), config.defaultLocale);
const logger = new GuildLogger(bot.client, settings);
const publisher = new ForumPublisher(bot.client, new PostRepository(), new TemplateRenderer());

const tmdb = config.tmdbApiKey ? new TmdbProvider(config.tmdbApiKey) : null;
const omdb = config.omdbApiKey ? new OmdbProvider(config.omdbApiKey) : null;
const movies = new MovieService({ searchProvider: (tmdb ?? omdb)!, imdbProvider: omdb });

bot
  .useLogger(logger)
  .useLocale((guildId) => settings.getLocale(guildId))
  .register(
    new MovieCommand({ movies, settings, publisher, logger, sessions: new SessionManager<MovieSearchState>() }),
    new SetupCommand({ settings, logger }),
  );

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    console.log('Shutting down...');
    void bot.stop().finally(() => process.exit(0));
  });
}

if (config.registerCommandsOnStart) {
  console.log(await registerCommands({ token: config.token, clientId: config.clientId, guildId: config.devGuildId }));
}

await bot.start(config.token);
