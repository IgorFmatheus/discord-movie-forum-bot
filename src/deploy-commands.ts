/**
 * Registers the slash commands with Discord. Run it again whenever
 * src/commands/definitions.ts changes.
 */
import { REST, Routes } from 'discord.js';
import { allCommandDefinitions } from './commands/definitions.js';
import { AppConfig } from './config/AppConfig.js';

const { token, clientId, devGuildId } = AppConfig.forDeploy();
const rest = new REST().setToken(token);
const body = allCommandDefinitions.map((d) => d.toJSON());

const route = devGuildId ? Routes.applicationGuildCommands(clientId, devGuildId) : Routes.applicationCommands(clientId);
await rest.put(route, { body });

console.log(`✅ Registered ${body.length} command(s) ${devGuildId ? `on guild ${devGuildId}` : 'globally'}.`);
