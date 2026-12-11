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
import type { GuildSettingsRepository } from '../repositories/GuildSettingsRepository.js';
import { LogLevel, type GuildLogger } from '../services/GuildLogger.js';
import type { GuildSettingKey } from '../types/guild.js';
import { ROLE_SLOT, SetupAction, SetupPanelView } from '../ui/SetupPanelView.js';
import { setupCommandDefinition } from './definitions.js';
import { SlashCommand, type GuildJoinListener } from './SlashCommand.js';

export interface SetupCommandDeps {
  settings: GuildSettingsRepository;
  logger: GuildLogger;
}

/**
 * /setup: panel with select menus to choose the movie forum, the movie chat,
 * the admin log chat and the role allowed to use the bot. Also sends the welcome message when the bot joins
 * a guild, with a button that opens the same panel.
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
      return interaction.reply({
        content: 'Apenas quem pode **Gerenciar servidor** pode configurar o bot.',
        flags: MessageFlags.Ephemeral,
      });
    }

    if (id.action === SetupAction.open) {
      return interaction.reply({ ...(await this.panel(interaction.guild)), flags: MessageFlags.Ephemeral });
    }

    if (id.action === SetupAction.role && interaction.isRoleSelectMenu()) {
      const roleId = interaction.values[0] ?? null;
      return this.save(interaction, 'allowedRoleId', roleId, ROLE_SLOT.label, roleId ? `<@&${roleId}>` : 'todos os membros');
    }

    const slot = SetupPanelView.findSlot(id.arg(0));
    if (id.action !== SetupAction.set || !slot || !interaction.isChannelSelectMenu()) return;

    const channelId = interaction.values[0] ?? null;
    return this.save(interaction, slot.setting, channelId, slot.label, channelId ? `<#${channelId}>` : 'removido');
  }

  private async save(
    interaction: MessageComponentInteraction<'cached'>,
    key: GuildSettingKey,
    value: string | null,
    label: string,
    shown: string,
  ): Promise<void> {
    await this.deps.settings.set(interaction.guildId, key, value);
    await interaction.update(await this.panel(interaction.guild));

    await this.deps.logger.log(interaction.guildId, {
      title: 'Configuração alterada',
      description: `**${label}:** ${shown}\n**Por:** <@${interaction.user.id}>`,
      level: LogLevel.info,
      user: interaction.user,
    });
  }

  /** Sends the welcome message to the system channel (or the first available text channel). */
  async onGuildJoin(guild: Guild): Promise<void> {
    const channel = SetupCommand.findWelcomeChannel(guild);
    if (channel?.isSendable()) await channel.send(this.view.welcome(guild));
  }

  private async panel(guild: Guild) {
    return this.view.panel(guild, await this.deps.settings.get(guild.id));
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
