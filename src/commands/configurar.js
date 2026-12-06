import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits as P,
  SlashCommandBuilder,
} from 'discord.js';
import { IMDB_YELLOW } from '../services/forum.js';
import { LogLevel } from '../services/logger.js';

export const componentPrefix = 'config';

export const data = new SlashCommandBuilder()
  .setName('configurar')
  .setDescription('Define o fórum de filmes, o chat de filmes e o chat de log dos administradores')
  .setDefaultMemberPermissions(P.ManageGuild)
  .setContexts(InteractionContextType.Guild);

const PERMISSION_NAMES = {
  ViewChannel: 'Ver canal',
  SendMessages: 'Enviar mensagens / Criar posts',
  SendMessagesInThreads: 'Enviar mensagens em tópicos',
  CreatePublicThreads: 'Criar tópicos públicos',
  EmbedLinks: 'Inserir links',
  ReadMessageHistory: 'Ver histórico de mensagens',
};

/** Os três canais configuráveis. */
const SLOTS = [
  {
    key: 'forum',
    field: 'forumChannelId',
    label: '📚 Fórum de filmes',
    help: 'onde os tópicos dos filmes são criados (obrigatório)',
    placeholder: 'Escolha o fórum de filmes',
    types: [ChannelType.GuildForum],
    perms: [P.ViewChannel, P.SendMessages, P.SendMessagesInThreads, P.CreatePublicThreads, P.EmbedLinks, P.ReadMessageHistory],
  },
  {
    key: 'movies',
    field: 'movieChannelId',
    label: '🎬 Chat de filmes',
    help: 'onde o bot anuncia cada filme novo (opcional)',
    placeholder: 'Escolha o chat padrão de filmes',
    types: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
    perms: [P.ViewChannel, P.SendMessages, P.EmbedLinks],
  },
  {
    key: 'log',
    field: 'logChannelId',
    label: '🛡️ Log dos administradores',
    help: 'registro de quem publicou o quê, mudanças e erros (opcional)',
    placeholder: 'Escolha o chat de log',
    types: [ChannelType.GuildText],
    perms: [P.ViewChannel, P.SendMessages, P.EmbedLinks],
  },
];

function describeSlot(guild, slot, channelId) {
  if (!channelId) return `**${slot.label}:** não definido\n-# ${slot.help}`;
  const channel = guild.channels.cache.get(channelId);
  if (!channel) return `**${slot.label}:** ❌ canal não encontrado (foi apagado?)\n-# ${slot.help}`;
  const missing = channel.permissionsFor(guild.members.me)?.missing(slot.perms) ?? [];
  const status = missing.length
    ? `⚠️ faltam permissões: ${missing.map((p) => PERMISSION_NAMES[p] ?? p).join(', ')}`
    : '✅';
  return `**${slot.label}:** <#${channelId}> ${status}\n-# ${slot.help}`;
}

async function panel(guild, ctx) {
  const config = await ctx.guildConfig.get(guild.id);
  const content = [
    '## ⚙️ Configuração do cine-bot',
    ...SLOTS.map((s) => describeSlot(guild, s, config[s.field])),
    '',
    '-# Escolha os canais nos menus abaixo. Para limpar um canal opcional, desmarque-o no menu.',
  ].join('\n');

  const components = SLOTS.map((slot) => {
    const menu = new ChannelSelectMenuBuilder()
      .setCustomId(`config:set:${slot.key}`)
      .setPlaceholder(slot.placeholder)
      .setChannelTypes(slot.types)
      .setMinValues(0)
      .setMaxValues(1);
    if (config[slot.field]) menu.setDefaultChannels(config[slot.field]);
    return new ActionRowBuilder().addComponents(menu);
  });

  return { content, components, allowedMentions: { parse: [] } };
}

export async function execute(interaction, ctx) {
  return interaction.reply({ ...(await panel(interaction.guild, ctx)), flags: MessageFlags.Ephemeral });
}

export async function handleComponent(interaction, ctx) {
  if (!interaction.memberPermissions?.has(P.ManageGuild)) {
    return interaction.reply({
      content: 'Apenas quem pode **Gerenciar servidor** pode configurar o bot.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const [, action, key] = interaction.customId.split(':');

  if (action === 'open') {
    return interaction.reply({ ...(await panel(interaction.guild, ctx)), flags: MessageFlags.Ephemeral });
  }

  if (action === 'set' && interaction.isChannelSelectMenu()) {
    const slot = SLOTS.find((s) => s.key === key);
    if (!slot) return;
    const channelId = interaction.values[0] ?? null;
    await ctx.guildConfig.set(interaction.guildId, { [slot.field]: channelId });
    await interaction.update(await panel(interaction.guild, ctx));

    await ctx.logger.log(interaction.guildId, {
      title: '⚙️ Configuração alterada',
      description: `**${slot.label}:** ${channelId ? `<#${channelId}>` : 'removido'}\n**Por:** <@${interaction.user.id}>`,
      level: LogLevel.info,
      user: interaction.user,
    });
  }
}

/** Mensagem enviada quando o bot entra em um servidor. */
export async function sendWelcome(guild) {
  const me = guild.members.me;
  const canSend = (c) => c?.isTextBased() && c.permissionsFor(me)?.has([P.ViewChannel, P.SendMessages, P.EmbedLinks]);

  const candidates = [
    guild.systemChannel,
    ...guild.channels.cache
      .filter((c) => c.type === ChannelType.GuildText)
      .sort((a, b) => a.rawPosition - b.rawPosition)
      .values(),
  ];
  const channel = candidates.find(canSend);
  if (!channel) return;

  const embed = new EmbedBuilder()
    .setColor(IMDB_YELLOW)
    .setTitle('🎬 Olá! Eu sou o cine-bot')
    .setDescription(
      [
        'Eu pesquiso filmes no **IMDb** e crio um tópico no fórum de filmes, sempre no mesmo modelo.',
        '',
        '**Para começar, um administrador precisa definir:**',
        '📚 o **fórum de filmes**, onde os tópicos são criados',
        '🎬 o **chat de filmes**, onde anuncio cada filme novo',
        '🛡️ o **chat de log**, só para os administradores',
        '',
        'Clique no botão abaixo ou use `/configurar`. Depois é só usar `/filme`!',
      ].join('\n'),
    );

  const button = new ButtonBuilder()
    .setCustomId('config:open')
    .setLabel('Configurar canais')
    .setEmoji('⚙️')
    .setStyle(ButtonStyle.Primary);

  await channel.send({ embeds: [embed], components: [new ActionRowBuilder().addComponents(button)] });
}
