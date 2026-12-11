import { InteractionContextType, Locale, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

/**
 * Slash command definitions, kept apart from the command classes so that
 * `deploy-commands` can register them without needing the API keys.
 *
 * Names are in English. Descriptions use Discord's own localization: each
 * user sees them in their Discord client language (English by default).
 */
export const movieCommandDefinition = new SlashCommandBuilder()
  .setName('movie')
  .setDescription('Search a movie on IMDb and create its post in the movie forum')
  .setDescriptionLocalization(Locale.PortugueseBR, 'Pesquisa um filme no IMDb e cria o post no fórum de filmes')
  .setContexts(InteractionContextType.Guild)
  .addStringOption((o) =>
    o
      .setName('title')
      .setDescription('Movie title (e.g. The Exorcist)')
      .setDescriptionLocalization(Locale.PortugueseBR, 'Título do filme (ex.: O Exorcista)')
      .setRequired(true)
      .setMaxLength(100),
  )
  .addIntegerOption((o) =>
    o
      .setName('year')
      .setDescription('Release year, to narrow the search')
      .setDescriptionLocalization(Locale.PortugueseBR, 'Ano de lançamento, para refinar a busca')
      .setMinValue(1880)
      .setMaxValue(2100),
  );

export const setupCommandDefinition = new SlashCommandBuilder()
  .setName('setup')
  .setDescription('Set the movie forum, channels, allowed role and language of the bot')
  .setDescriptionLocalization(Locale.PortugueseBR, 'Define o fórum de filmes, os canais, o cargo com acesso e o idioma do bot')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setContexts(InteractionContextType.Guild);

export const allCommandDefinitions = [movieCommandDefinition, setupCommandDefinition] as const;
