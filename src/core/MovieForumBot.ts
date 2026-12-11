import {
  Client,
  Events,
  GatewayIntentBits,
  MessageFlags,
  type Guild,
  type Interaction,
  type RepliableInteraction,
} from 'discord.js';
import { isGuildJoinListener, type SlashCommand } from '../commands/SlashCommand.js';
import { DEFAULT_LOCALE, messages, type Locale } from '../i18n/index.js';
import { LogLevel, type GuildLogger } from '../services/GuildLogger.js';
import { UI } from '../ui/components.js';
import { CustomId } from './CustomId.js';
import { UserFacingError } from './errors.js';

/**
 * Discord client + routing: dispatches each slash command and each button/select
 * click to the command that owns it, and handles errors uniformly.
 */
export class MovieForumBot {
  private readonly commands = new Map<string, SlashCommand>();
  private logger: GuildLogger | null = null;
  private resolveLocale: (guildId: string) => Promise<Locale> = async () => DEFAULT_LOCALE;

  constructor(
    // Guilds intent only: the bot uses slash commands and never reads messages.
    readonly client: Client = new Client({ intents: [GatewayIntentBits.Guilds] }),
  ) {}

  register(...commands: SlashCommand[]): this {
    for (const command of commands) this.commands.set(command.name, command);
    return this;
  }

  useLogger(logger: GuildLogger): this {
    this.logger = logger;
    return this;
  }

  /** How to find a guild's language, for error messages. */
  useLocale(resolve: (guildId: string) => Promise<Locale>): this {
    this.resolveLocale = resolve;
    return this;
  }

  async start(token: string): Promise<void> {
    this.client.once(Events.ClientReady, (c) => {
      console.log(`Logged in as ${c.user.tag} on ${c.guilds.cache.size} guild(s)`);
    });
    this.client.on(Events.GuildCreate, (guild) => void this.onGuildJoin(guild));
    this.client.on(Events.InteractionCreate, (interaction) => void this.onInteraction(interaction));
    await this.client.login(token);
  }

  async stop(): Promise<void> {
    await this.client.destroy();
  }

  private async onGuildJoin(guild: Guild): Promise<void> {
    console.log(`Joined guild ${guild.name} (${guild.id})`);
    for (const command of this.commands.values()) {
      if (!isGuildJoinListener(command)) continue;
      await command.onGuildJoin(guild).catch((err: Error) => console.error(`${command.name}.onGuildJoin failed:`, err.message));
    }
  }

  private async onInteraction(interaction: Interaction): Promise<void> {
    // Every command is guild-only
    if (!interaction.inCachedGuild()) return;
    try {
      if (interaction.isChatInputCommand()) {
        await this.commands.get(interaction.commandName)?.execute(interaction);
      } else if (interaction.isMessageComponent()) {
        const command = [...this.commands.values()].find((c) => c.ownsComponent(interaction.customId));
        await command?.handleComponent(interaction, CustomId.parse(interaction.customId));
      }
    } catch (err) {
      await this.handleError(interaction, err as Error);
    }
  }

  private async handleError(interaction: Interaction<'cached'>, err: Error): Promise<void> {
    const expected = err instanceof UserFacingError;
    if (!expected) console.error(err);

    const t = messages(await this.resolveLocale(interaction.guildId).catch(() => DEFAULT_LOCALE));
    if (interaction.isRepliable()) {
      await MovieForumBot.replyError(interaction, expected ? err.describe(t) : t.common.somethingWentWrong(err.message));
    }
    if (!expected) {
      await this.logger?.log(interaction.guildId, {
        title: t.common.errorLogTitle,
        description: `\`${err.message}\``,
        level: LogLevel.error,
        user: interaction.user,
      });
    }
  }

  private static async replyError(interaction: RepliableInteraction, message: string): Promise<void> {
    try {
      if (!interaction.deferred && !interaction.replied) {
        await interaction.reply({ content: message, flags: MessageFlags.Ephemeral });
        return;
      }
      // Components V2 messages reject "content": try both formats
      await interaction
        .editReply({ content: message, embeds: [], components: [] })
        .catch(() => interaction.editReply(UI.textMessage(message)));
    } catch {
      /* interaction expired: nothing to do */
    }
  }
}
