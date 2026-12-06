import type {
  ChatInputCommandInteraction,
  Guild,
  MessageComponentInteraction,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from 'discord.js';
import { CustomId } from '../core/CustomId.js';

/** What Discord needs to register a command. */
export interface CommandDefinition {
  readonly name: string;
  toJSON(): RESTPostAPIChatInputApplicationCommandsJSONBody;
}

/**
 * Base class for every slash command. Each command:
 *  - handles its own invocation in `execute`;
 *  - optionally handles button/select clicks whose custom_id starts with `componentPrefix`.
 */
export abstract class SlashCommand {
  abstract readonly definition: CommandDefinition;

  /** custom_id prefix of this command's components; `null` if it has none. */
  readonly componentPrefix: string | null = null;

  get name(): string {
    return this.definition.name;
  }

  abstract execute(interaction: ChatInputCommandInteraction<'cached'>): Promise<unknown>;

  handleComponent(_interaction: MessageComponentInteraction<'cached'>, _id: CustomId): Promise<unknown> {
    return Promise.resolve();
  }

  ownsComponent(customId: string): boolean {
    return this.componentPrefix !== null && CustomId.parse(customId).prefix === this.componentPrefix;
  }
}

/** Commands that react to the bot joining a guild. */
export interface GuildJoinListener {
  onGuildJoin(guild: Guild): Promise<void>;
}

export function isGuildJoinListener(value: object): value is GuildJoinListener {
  return typeof (value as Partial<GuildJoinListener>).onGuildJoin === 'function';
}
