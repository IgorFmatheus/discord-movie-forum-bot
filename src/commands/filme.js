import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  StringSelectMenuBuilder,
} from 'discord.js';
import { buildMovieEmbed, createMoviePost, findExistingThread, getForumChannel } from '../services/forum.js';
import { truncate } from '../services/template.js';

export const data = new SlashCommandBuilder()
  .setName('filme')
  .setDescription('Pesquisa filmes no IMDb e cria posts no fórum')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageThreads)
  .addSubcommand((sub) =>
    sub
      .setName('buscar')
      .setDescription('Pesquisa um filme no IMDb e mostra uma prévia do post')
      .addStringOption((o) => o.setName('titulo').setDescription('Título do filme').setRequired(true))
      .addIntegerOption((o) => o.setName('ano').setDescription('Ano de lançamento').setMinValue(1880).setMaxValue(2100)),
  )
  .addSubcommand((sub) =>
    sub
      .setName('postar')
      .setDescription('Cria o post de um filme no fórum')
      .addStringOption((o) =>
        o.setName('filme').setDescription('Título, ID ou link do IMDb').setRequired(true).setAutocomplete(true),
      )
      .addBooleanOption((o) => o.setName('forcar').setDescription('Postar mesmo que o filme já tenha um tópico')),
  );

const SELECT_ID = 'filme:select';
const POST_PREFIX = 'filme:post:';

// ---- Slash command ---------------------------------------------------------

export async function execute(interaction, ctx) {
  const sub = interaction.options.getSubcommand();
  if (sub === 'buscar') return search(interaction, ctx);
  if (sub === 'postar') return post(interaction, ctx);
}

async function search(interaction, { omdb }) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const query = interaction.options.getString('titulo', true);
  const year = interaction.options.getInteger('ano') ?? undefined;

  const results = await omdb.search(query, { year });
  if (results.length === 0) {
    return interaction.editReply(`Nenhum filme encontrado para **${query}**.`);
  }

  const menu = new StringSelectMenuBuilder()
    .setCustomId(SELECT_ID)
    .setPlaceholder('Escolha o filme para ver a prévia')
    .addOptions(
      results.slice(0, 25).map((m) => ({
        label: truncate(m.title, 100),
        description: `${m.year} · ${m.imdbId}`,
        value: m.imdbId,
      })),
    );

  return interaction.editReply({
    content: `Encontrei **${results.length}** resultado(s) para **${query}**:`,
    components: [new ActionRowBuilder().addComponents(menu)],
  });
}

async function post(interaction, ctx) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const input = interaction.options.getString('filme', true);
  const force = interaction.options.getBoolean('forcar') ?? false;

  const movie = await ctx.omdb.resolve(input);
  if (!movie) return interaction.editReply(`Não encontrei nenhum filme para **${input}**.`);

  return publish(interaction, ctx, movie, force);
}

// ---- Componentes (menu de seleção e botão) ---------------------------------

export function handlesComponent(customId) {
  return customId === SELECT_ID || customId.startsWith(POST_PREFIX);
}

export async function handleComponent(interaction, ctx) {
  if (interaction.isStringSelectMenu() && interaction.customId === SELECT_ID) {
    await interaction.deferUpdate();
    const movie = await ctx.omdb.getById(interaction.values[0]);
    if (!movie) return interaction.editReply({ content: 'Filme não encontrado.', components: [] });
    return showPreview(interaction, movie);
  }

  if (interaction.isButton() && interaction.customId.startsWith(POST_PREFIX)) {
    const [imdbId, flag] = interaction.customId.slice(POST_PREFIX.length).split(':');
    await interaction.deferUpdate();
    const movie = await ctx.omdb.getById(imdbId);
    if (!movie) return interaction.editReply({ content: 'Filme não encontrado.', components: [], embeds: [] });
    return publish(interaction, ctx, movie, flag === 'force');
  }
}

async function showPreview(interaction, movie) {
  const embed = buildMovieEmbed(movie)
    .setDescription(truncate(movie.plot ?? '', 1000))
    .addFields(
      { name: 'Gênero', value: movie.genres || '—', inline: true },
      { name: 'Direção', value: movie.director || '—', inline: true },
      { name: 'IMDb', value: `⭐ ${movie.imdbRating}/10`, inline: true },
    );

  const button = new ButtonBuilder()
    .setCustomId(`${POST_PREFIX}${movie.imdbId}`)
    .setLabel('Publicar no fórum')
    .setEmoji('📌')
    .setStyle(ButtonStyle.Success);

  return interaction.editReply({
    content: 'Prévia do filme:',
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(button)],
  });
}

async function publish(interaction, { config, store }, movie, force) {
  const forum = await getForumChannel(interaction.client, config.forumChannelId);

  if (!force) {
    const existing = await findExistingThread(forum, store, movie.imdbId);
    if (existing) {
      const again = new ButtonBuilder()
        .setCustomId(`${POST_PREFIX}${movie.imdbId}:force`)
        .setLabel('Postar mesmo assim')
        .setStyle(ButtonStyle.Danger);
      return interaction.editReply({
        content: `**${movie.title}** já tem um tópico: ${existing.url}`,
        embeds: [],
        components: [new ActionRowBuilder().addComponents(again)],
      });
    }
  }

  const thread = await createMoviePost({ forum, store, movie, author: interaction.user });
  return interaction.editReply({
    content: `✅ Post criado: ${thread.url}`,
    embeds: [],
    components: [],
  });
}

// ---- Autocomplete ----------------------------------------------------------

export async function autocomplete(interaction, { omdb }) {
  const query = interaction.options.getFocused().trim();
  if (query.length < 3) return interaction.respond([]);

  const results = await omdb.search(query).catch(() => []);
  return interaction.respond(
    results.slice(0, 25).map((m) => ({
      name: truncate(`${m.title} (${m.year})`, 100),
      value: m.imdbId,
    })),
  );
}
