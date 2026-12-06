import { REST, Routes } from 'discord.js';
import { allCommandDefinitions } from './definitions.js';

export interface RegisterCommandsOptions {
  token: string;
  clientId: string;
  /** Registers on this guild only (instant); null registers globally. */
  guildId: string | null;
}

/** Registers (overwrites) the bot's slash commands with Discord. Idempotent. */
export async function registerCommands({ token, clientId, guildId }: RegisterCommandsOptions): Promise<string> {
  const rest = new REST().setToken(token);
  const body = allCommandDefinitions.map((d) => d.toJSON());
  const route = guildId ? Routes.applicationGuildCommands(clientId, guildId) : Routes.applicationCommands(clientId);
  await rest.put(route, { body });
  return `Registered ${body.length} command(s) ${guildId ? `on guild ${guildId}` : 'globally'}.`;
}
