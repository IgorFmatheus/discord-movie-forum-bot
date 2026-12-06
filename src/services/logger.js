import { EmbedBuilder } from 'discord.js';

export const LogLevel = {
  info: 0x5865f2,
  success: 0x57f287,
  warn: 0xfee75c,
  error: 0xed4245,
};

/** Envia registros para o chat de log dos administradores (se configurado). */
export class GuildLogger {
  constructor(client, guildConfig) {
    this.client = client;
    this.guildConfig = guildConfig;
  }

  async log(guildId, { title, description, level = LogLevel.info, user, url, thumbnail }) {
    try {
      const { logChannelId } = await this.guildConfig.get(guildId);
      if (!logChannelId) return;
      const channel = await this.client.channels.fetch(logChannelId).catch(() => null);
      if (!channel?.isTextBased()) return;

      const embed = new EmbedBuilder().setColor(level).setTitle(title).setTimestamp();
      if (description) embed.setDescription(description);
      if (url) embed.setURL(url);
      if (thumbnail) embed.setThumbnail(thumbnail);
      if (user) embed.setFooter({ text: `${user.tag} (${user.id})`, iconURL: user.displayAvatarURL() });

      await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    } catch (err) {
      console.error(`Falha ao enviar log no servidor ${guildId}:`, err.message);
    }
  }
}
