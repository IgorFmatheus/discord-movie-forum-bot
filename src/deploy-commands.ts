/**
 * Registers the slash commands with Discord. Run it again whenever
 * src/commands/definitions.ts changes (or set REGISTER_COMMANDS_ON_START=true).
 */
import { registerCommands } from './commands/registerCommands.js';
import { AppConfig } from './config/AppConfig.js';

const { token, clientId, devGuildId } = AppConfig.forDeploy();
console.log(await registerCommands({ token, clientId, guildId: devGuildId }));
