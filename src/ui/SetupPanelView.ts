import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  PermissionFlagsBits as P,
  RoleSelectMenuBuilder,
  type Guild,
  type PermissionsString,
} from 'discord.js';
import { CustomId } from '../core/CustomId.js';
import { IMDB_YELLOW } from '../services/ForumPublisher.js';
import type { GuildSettingKey, GuildSettings } from '../types/guild.js';

/** A configurable channel. `label`, `help` and `placeholder` are user-facing. */
export interface ChannelSlot {
  readonly id: string;
  readonly setting: Exclude<GuildSettingKey, 'allowedRoleId'>;
  readonly label: string;
  readonly help: string;
  readonly placeholder: string;
  readonly channelTypes: readonly (ChannelType.GuildForum | ChannelType.GuildText | ChannelType.GuildAnnouncement)[];
  readonly permissions: readonly bigint[];
}

export const CHANNEL_SLOTS: readonly ChannelSlot[] = [
  {
    id: 'forum',
    setting: 'forumChannelId',
    label: 'Fórum de filmes',
    help: 'onde os tópicos dos filmes são criados (obrigatório)',
    placeholder: 'Escolha o fórum de filmes',
    channelTypes: [ChannelType.GuildForum],
    permissions: [P.ViewChannel, P.SendMessages, P.SendMessagesInThreads, P.CreatePublicThreads, P.EmbedLinks, P.ReadMessageHistory],
  },
  {
    id: 'movies',
    setting: 'movieChannelId',
    label: 'Chat de filmes',
    help: 'onde o bot anuncia cada filme novo (opcional)',
    placeholder: 'Escolha o chat padrão de filmes',
    channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
    permissions: [P.ViewChannel, P.SendMessages, P.EmbedLinks],
  },
  {
    id: 'log',
    setting: 'logChannelId',
    label: 'Log dos administradores',
    help: 'registro de quem publicou o quê, mudanças e erros (opcional)',
    placeholder: 'Escolha o chat de log',
    channelTypes: [ChannelType.GuildText],
    permissions: [P.ViewChannel, P.SendMessages, P.EmbedLinks],
  },
];

/** Permission names as shown to the user. */
const PERMISSION_LABELS: Partial<Record<PermissionsString, string>> = {
  ViewChannel: 'Ver canal',
  SendMessages: 'Enviar mensagens / Criar posts',
  SendMessagesInThreads: 'Enviar mensagens em tópicos',
  CreatePublicThreads: 'Criar tópicos públicos',
  EmbedLinks: 'Inserir links',
  ReadMessageHistory: 'Ver histórico de mensagens',
};

/** The role slot (who may use /movie). User-facing texts. */
export const ROLE_SLOT = {
  label: 'Cargo com acesso ao bot',
  help: 'quem pode usar `/movie`; sem cargo definido, todos podem. Quem pode Gerenciar servidor sempre pode.',
  placeholder: 'Escolha o cargo que pode usar o bot',
} as const;

export const SetupAction = { open: 'open', set: 'set', role: 'role' } as const;

/** /setup panel and the welcome message. */
export class SetupPanelView {
  constructor(private readonly prefix: string) {}

  static findSlot(id: string | undefined): ChannelSlot | undefined {
    return CHANNEL_SLOTS.find((s) => s.id === id);
  }

  /** Status of each setting plus one select menu per channel slot and one for the role. */
  panel(guild: Guild, settings: GuildSettings) {
    const content = [
      `## Configuração do ${SetupPanelView.botName(guild)}`,
      ...CHANNEL_SLOTS.map((slot) => this.describe(guild, slot, settings[slot.setting])),
      this.describeRole(guild, settings.allowedRoleId),
      '',
      '-# Escolha nos menus abaixo. Para limpar um item opcional, desmarque-o no menu.',
    ].join('\n');

    const components = CHANNEL_SLOTS.map((slot) => {
      const menu = new ChannelSelectMenuBuilder()
        .setCustomId(CustomId.build(this.prefix, SetupAction.set, slot.id))
        .setPlaceholder(slot.placeholder)
        .setChannelTypes(...slot.channelTypes)
        .setMinValues(0)
        .setMaxValues(1);
      const current = settings[slot.setting];
      if (current) menu.setDefaultChannels(current);
      return new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(menu);
    });

    const roleMenu = new RoleSelectMenuBuilder()
      .setCustomId(CustomId.build(this.prefix, SetupAction.role))
      .setPlaceholder(ROLE_SLOT.placeholder)
      .setMinValues(0)
      .setMaxValues(1);
    if (settings.allowedRoleId) roleMenu.setDefaultRoles(settings.allowedRoleId);

    return {
      content,
      components: [...components, new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(roleMenu)],
      allowedMentions: { parse: [] },
    };
  }

  /** Message sent when the bot joins a guild. */
  welcome(guild: Guild) {
    const embed = new EmbedBuilder()
      .setColor(IMDB_YELLOW)
      .setTitle(`Olá! Eu sou o ${SetupPanelView.botName(guild)}`)
      .setDescription(
        [
          'Eu pesquiso filmes no **IMDb** e crio um tópico no fórum de filmes, sempre no mesmo modelo.',
          '',
          '**Para começar, um administrador precisa definir:**',
          '- o **fórum de filmes**, onde os tópicos são criados',
          '- o **chat de filmes**, onde anuncio cada filme novo',
          '- o **chat de log**, só para os administradores',
          '- o **cargo** que pode usar o bot (opcional)',
          '',
          'Clique no botão abaixo ou use `/setup`. Depois é só usar `/movie`!',
        ].join('\n'),
      );
    const button = new ButtonBuilder()
      .setCustomId(CustomId.build(this.prefix, SetupAction.open))
      .setLabel('Configurar o bot')
      .setStyle(ButtonStyle.Primary);
    return { embeds: [embed], components: [new ActionRowBuilder<ButtonBuilder>().addComponents(button)] };
  }

  /** The bot's display name in the guild (e.g. its nickname), as users see it. */
  static botName(guild: Guild): string {
    return guild.members.me?.displayName ?? guild.client.user.displayName;
  }

  private describeRole(guild: Guild, roleId: string | undefined): string {
    const header = `**${ROLE_SLOT.label}:**`;
    if (!roleId) return `${header} todos os membros\n-# ${ROLE_SLOT.help}`;
    if (!guild.roles.cache.has(roleId)) return `${header} cargo não encontrado (foi apagado?)\n-# ${ROLE_SLOT.help}`;
    return `${header} <@&${roleId}>\n-# ${ROLE_SLOT.help}`;
  }

  private describe(guild: Guild, slot: ChannelSlot, channelId: string | undefined): string {
    const header = `**${slot.label}:**`;
    if (!channelId) return `${header} não definido\n-# ${slot.help}`;

    const channel = guild.channels.cache.get(channelId);
    if (!channel) return `${header} canal não encontrado (foi apagado?)\n-# ${slot.help}`;

    const me = guild.members.me;
    const missing = me ? channel.permissionsFor(me).missing([...slot.permissions]) : [];
    const status = missing.length
      ? `(faltam permissões: ${missing.map((p) => PERMISSION_LABELS[p] ?? p).join(', ')})`
      : '';
    return `${header} <#${channelId}>${status ? ` ${status}` : ''}\n-# ${slot.help}`;
  }
}
