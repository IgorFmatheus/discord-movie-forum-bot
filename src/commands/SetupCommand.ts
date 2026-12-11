import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits as P,
  type ChatInputCommandInteraction,
  type Guild,
  type GuildBasedChannel,
  type MessageComponentInteraction,
} from 'discord.js';
import type { CustomId } from '../core/CustomId.js';
import { isLocale, messages, type Messages } from '../i18n/index.js';
import type { GuildSettingsRepository } from '../repositories/GuildSettingsRepository.js';
import { LogLevel, type GuildLogger } from '../services/GuildLogger.js';
import type { GuildSettingKey, GuildSettings } from '../types/guild.js';
import { SetupAction, SetupPanelView } from '../ui/SetupPanelView.js';
import { setupCommandDefinition } from './definitions.js';
import { SlashCommand, type GuildJoinListener } from './SlashCommand.js';

export interface SetupCommandDeps {
  settings: GuildSettingsRepository;
  logger: GuildLogger;
}

/** Label and value of a setting change, as written to the admin log. */
type ChangeDescription = (t: Messages) => { label: string; shown: string };

/**
 * /setup: panel with select menus to choose the movie forum, the movie chat,
 * the admin log chat, the role allowed to use the bot and the bot's language.
 * Also sends the welcome message when the bot joins a guild, with a button
 * that opens the same panel.
 */
export class SetupCommand extends SlashCommand implements GuildJoinListener {
  readonly definition = setupCommandDefinition;
  override readonly componentPrefix = 'setup';
  private readonly view = new SetupPanelView(this.componentPrefix);

  constructor(private readonly deps: SetupCommandDeps) {
    super();
  }

  async execute(interaction: ChatInputCommandInteraction<'cached'>): Promise<unknown> {
    return interaction.reply({ ...(await this.panel(interaction.guild)), flags: MessageFlags.Ephemeral });
  }

  override async handleComponent(interaction: MessageComponentInteraction<'cached'>, id: CustomId): Promise<unknown> {
    if (!interaction.memberPermissions.has(P.ManageGuild)) {
      const t = messages(await this.deps.settings.getLocale(interaction.guildId));
      return interaction.reply({ content: t.setup.onlyManagers, flags: MessageFlags.Ephemeral });
    }

    if (id.action === SetupAction.open) {
      return interaction.reply({ ...(await this.panel(interaction.guild)), flags: MessageFlags.Ephemeral });
    }

    if (id.action === SetupAction.language && interaction.isStringSelectMenu()) {
      const locale = interaction.values[0];
      if (!isLocale(locale)) return;
      return this.save(interaction, 'locale', locale, (t) => ({ label: t.setup.language.label, shown: t.languageName }));
    }

    if (id.action === SetupAction.role && interaction.isRoleSelectMenu()) {
      const roleId = interaction.values[0] ?? null;
      return this.save(interaction, 'allowedRoleId', roleId, (t) => ({
        label: t.setup.role.label,
        shown: roleId ? `<@&${roleId}>` : t.setup.role.everyone,
      }));
    }

    const slot = SetupPanelView.findSlot(id.arg(0));
    if (id.action !== SetupAction.set || !slot || !interaction.isChannelSelectMenu()) return;

    const channelId = interaction.values[0] ?? null;
    return this.save(interaction, slot.setting, channelId, (t) => ({
      label: t.setup.slots[slot.id].label,
      shown: channelId ? `<#${channelId}>` : t.setup.removed,
    }));
  }

  /** Saves a setting, refreshes the panel and logs the change (in the guild's new language). */
  private async save<K extends GuildSettingKey>(
    interaction: MessageComponentInteraction<'cached'>,
    key: K,
    value: GuildSettings[K] | null,
    describe: ChangeDescription,
  ): Promise<void> {
    const settings = await this.deps.settings.set(interaction.guildId, key, value);
    await interaction.update(this.view.panel(interaction.guild, settings, this.deps.settings.localeOf(settings)));

    const t = messages(this.deps.settings.localeOf(settings));
    const { label, shown } = describe(t);
    await this.deps.logger.log(interaction.guildId, {
      title: t.setup.changedLogTitle,
      description: `**${label}:** ${shown}\n**${t.common.by}:** <@${interaction.user.id}>`,
      level: LogLevel.info,
      user: interaction.user,
    });
  }

  /** Sends the welcome message to the system channel (or the first available text channel). */
  async onGuildJoin(guild: Guild): Promise<void> {
    const channel = SetupCommand.findWelcomeChannel(guild);
    if (channel?.isSendable()) await channel.send(this.view.welcome(guild, await this.deps.settings.getLocale(guild.id)));
  }

  private async panel(guild: Guild) {
    const settings = await this.deps.settings.get(guild.id);
    return this.view.panel(guild, settings, this.deps.settings.localeOf(settings));
  }

  private static findWelcomeChannel(guild: Guild): GuildBasedChannel | undefined {
    const me = guild.members.me;
    if (!me) return undefined;
    const canSend = (c: GuildBasedChannel | null): c is GuildBasedChannel =>
      !!c?.isTextBased() && c.permissionsFor(me).has([P.ViewChannel, P.SendMessages, P.EmbedLinks]);

    const textChannels = [...guild.channels.cache.values()]
      .filter((c) => c.type === ChannelType.GuildText)
      .sort((a, b) => a.rawPosition - b.rawPosition);
    const candidates: (GuildBasedChannel | null)[] = [guild.systemChannel, ...textChannels];
    return candidates.find(canSend);
  }
}
