import { InteractionContextType, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

/**
 * Slash command definitions, kept apart from the command classes so that
 * `deploy-commands` can register them without needing the API keys.
 * Names are in English; descriptions are user-facing, so they are in Portuguese.
 */
export const movieCommandDefinition = new SlashCommandBuilder()
  .setName('movie')
  .setDescription('Pesquisa um filme no IMDb e cria o post no fórum de filmes')
  .setContexts(InteractionContextType.Guild)
  .addStringOption((o) =>
    o.setName('title').setDescription('Título do filme (ex.: O Exorcista)').setRequired(true).setMaxLength(100),
  )
  .addIntegerOption((o) =>
    o.setName('year').setDescription('Ano de lançamento, para refinar a busca').setMinValue(1880).setMaxValue(2100),
  );

export const setupCommandDefinition = new SlashCommandBuilder()
  .setName('setup')
  .setDescription('Define o fórum de filmes, o chat de filmes e o chat de log dos administradores')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setContexts(InteractionContextType.Guild);

export const allCommandDefinitions = [movieCommandDefinition, setupCommandDefinition] as const;
