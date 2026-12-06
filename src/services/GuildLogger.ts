import { EmbedBuilder, type Client, type User } from 'discord.js';
import type { GuildSettingsRepository } from '../repositories/GuildSettingsRepository.js';

/** Embed color per log level. */
export const LogLevel = {
  info: 0x5865f2,
  success: 0x57f287,
  warn: 0xfee75c,
  error: 0xed4245,
} as const;

export type LogLevel = (typeof LogLevel)[keyof typeof LogLevel];

export interface LogEntry {
  title: string;
  description?: string;
  level?: LogLevel;
  user?: User;
  url?: string;
  thumbnail?: string | null;
}

/** Sends entries to the admin log chat (if configured). */
export class GuildLogger {
  constructor(
    private readonly client: Client,
    private readonly settings: GuildSettingsRepository,
  ) {}

  async log(guildId: string, entry: LogEntry): Promise<void> {
    try {
      const { logChannelId } = await this.settings.get(guildId);
      if (!logChannelId) return;
      const channel = await this.client.channels.fetch(logChannelId).catch(() => null);
      if (!channel?.isSendable()) return;
      await channel.send({ embeds: [GuildLogger.toEmbed(entry)], allowedMentions: { parse: [] } });
    } catch (err) {
      // Logging must never break the main action
      console.error(`Failed to send log entry on guild ${guildId}:`, (err as Error).message);
    }
  }

  private static toEmbed({ title, description, level = LogLevel.info, user, url, thumbnail }: LogEntry): EmbedBuilder {
    const embed = new EmbedBuilder().setColor(level).setTitle(title).setTimestamp();
    if (description) embed.setDescription(description);
    if (url) embed.setURL(url);
    if (thumbnail) embed.setThumbnail(thumbnail);
    if (user) embed.setFooter({ text: `${user.tag} (${user.id})`, iconURL: user.displayAvatarURL() });
    return embed;
  }
}
