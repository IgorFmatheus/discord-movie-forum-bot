import { REST, Routes } from 'discord.js';
import { loadConfig } from './config.js';
import { commands } from './commands/index.js';

const config = loadConfig({ forDeploy: true });
const rest = new REST().setToken(config.token);
const body = commands.map((c) => c.data.toJSON());

const route = config.guildId
  ? Routes.applicationGuildCommands(config.clientId, config.guildId)
  : Routes.applicationCommands(config.clientId);

await rest.put(route, { body });
console.log(`✅ ${body.length} comando(s) registrado(s) ${config.guildId ? `no servidor ${config.guildId}` : 'globalmente'}.`);
