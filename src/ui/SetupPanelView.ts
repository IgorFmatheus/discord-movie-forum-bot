import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  EmbedBuilder,
  PermissionFlagsBits as P,
  RoleSelectMenuBuilder,
  StringSelectMenuBuilder,
  type Guild,
} from 'discord.js';
import { CustomId } from '../core/CustomId.js';
import { LOCALES, messages, type Locale, type Messages } from '../i18n/index.js';
import { IMDB_YELLOW } from '../services/ForumPublisher.js';
import type { GuildSettingKey, GuildSettings } from '../types/guild.js';

/** A configurable channel. Its user-facing texts live in `Messages.setup.slots`. */
export interface ChannelSlot {
  readonly id: keyof Messages['setup']['slots'];
  readonly setting: Exclude<GuildSettingKey, 'allowedRoleId' | 'locale'>;
  readonly channelTypes: readonly (ChannelType.GuildForum | ChannelType.GuildText | ChannelType.GuildAnnouncement)[];
  readonly permissions: readonly bigint[];
}

export const CHANNEL_SLOTS: readonly ChannelSlot[] = [
  {
    id: 'forum',
    setting: 'forumChannelId',
    channelTypes: [ChannelType.GuildForum],
    permissions: [P.ViewChannel, P.SendMessages, P.SendMessagesInThreads, P.CreatePublicThreads, P.EmbedLinks, P.ReadMessageHistory],
  },
  {
    id: 'movies',
    setting: 'movieChannelId',
    channelTypes: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
    permissions: [P.ViewChannel, P.SendMessages, P.EmbedLinks],
  },
  {
    id: 'log',
    setting: 'logChannelId',
    channelTypes: [ChannelType.GuildText],
    permissions: [P.ViewChannel, P.SendMessages, P.EmbedLinks],
  },
];

export const SetupAction = { open: 'open', set: 'set', role: 'role', language: 'language' } as const;

/** /setup panel and the welcome message, in the guild's language. */
export class SetupPanelView {
  constructor(private readonly prefix: string) {}

  static findSlot(id: string | undefined): ChannelSlot | undefined {
    return CHANNEL_SLOTS.find((s) => s.id === id);
  }

  /** The bot's display name in the guild (e.g. its nickname), as users see it. */
  static botName(guild: Guild): string {
    return guild.members.me?.displayName ?? guild.client.user.displayName;
  }

  /**
   * Status of each setting plus one select menu per channel slot, one for the
   * role and one for the language (5 rows, Discord's maximum).
   */
  panel(guild: Guild, settings: GuildSettings, locale: Locale) {
    const t = messages(locale);
    const content = [
      t.setup.title(SetupPanelView.botName(guild)),
      ...CHANNEL_SLOTS.map((slot) => this.describeChannel(guild, slot, settings[slot.setting], t)),
      this.describeRole(guild, settings.allowedRoleId, t),
      `**${t.setup.language.label}:** ${t.languageName}\n-# ${t.setup.language.help}`,
      '',
      t.setup.footer,
    ].join('\n');

    const channelRows = CHANNEL_SLOTS.map((slot) => {
      const menu = new ChannelSelectMenuBuilder()
        .setCustomId(CustomId.build(this.prefix, SetupAction.set, slot.id))
        .setPlaceholder(t.setup.slots[slot.id].placeholder)
        .setChannelTypes(...slot.channelTypes)
        .setMinValues(0)
        .setMaxValues(1);
      const current = settings[slot.setting];
      if (current) menu.setDefaultChannels(current);
      return new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(menu);
    });

    const roleMenu = new RoleSelectMenuBuilder()
      .setCustomId(CustomId.build(this.prefix, SetupAction.role))
      .setPlaceholder(t.setup.role.placeholder)
      .setMinValues(0)
      .setMaxValues(1);
    if (settings.allowedRoleId) roleMenu.setDefaultRoles(settings.allowedRoleId);

    const languageMenu = new StringSelectMenuBuilder()
      .setCustomId(CustomId.build(this.prefix, SetupAction.language))
      .setPlaceholder(t.setup.language.placeholder)
      .addOptions(LOCALES.map((l) => ({ label: messages(l).languageName, value: l, default: l === locale })));

    return {
      content,
      components: [
        ...channelRows,
        new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(roleMenu),
        new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(languageMenu),
      ],
      allowedMentions: { parse: [] },
    };
  }

  /** Message sent when the bot joins a guild. */
  welcome(guild: Guild, locale: Locale) {
    const t = messages(locale);
    const embed = new EmbedBuilder()
      .setColor(IMDB_YELLOW)
      .setTitle(t.welcome.title(SetupPanelView.botName(guild)))
      .setDescription(t.welcome.body);
    const button = new ButtonBuilder()
      .setCustomId(CustomId.build(this.prefix, SetupAction.open))
      .setLabel(t.welcome.button)
      .setStyle(ButtonStyle.Primary);
    return { embeds: [embed], components: [new ActionRowBuilder<ButtonBuilder>().addComponents(button)] };
  }

  private describeRole(guild: Guild, roleId: string | undefined, t: Messages): string {
    const { role } = t.setup;
    const header = `**${role.label}:**`;
    if (!roleId) return `${header} ${role.everyone}\n-# ${role.help}`;
    if (!guild.roles.cache.has(roleId)) return `${header} ${role.notFound}\n-# ${role.help}`;
    return `${header} <@&${roleId}>\n-# ${role.help}`;
  }

  private describeChannel(guild: Guild, slot: ChannelSlot, channelId: string | undefined, t: Messages): string {
    const texts = t.setup.slots[slot.id];
    const header = `**${texts.label}:**`;
    if (!channelId) return `${header} ${t.setup.notSet}\n-# ${texts.help}`;

    const channel = guild.channels.cache.get(channelId);
    if (!channel) return `${header} ${t.setup.channelNotFound}\n-# ${texts.help}`;

    const me = guild.members.me;
    const missing = me ? channel.permissionsFor(me).missing([...slot.permissions]) : [];
    const status = missing.length
      ? ` ${t.setup.missingPermissions(missing.map((p) => t.setup.permissionLabels[p] ?? p).join(', '))}`
      : '';
    return `${header} <#${channelId}>${status}\n-# ${texts.help}`;
  }
}
