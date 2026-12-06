import { Client, Events, GatewayIntentBits, MessageFlags } from 'discord.js';
import { loadConfig } from './config.js';
import { commands } from './commands/index.js';
import { sendWelcome } from './commands/configurar.js';
import { OmdbClient } from './services/omdb.js';
import { TmdbClient } from './services/tmdb.js';
import { MovieService } from './services/movies.js';
import { GuildConfigStore, PostStore } from './services/store.js';
import { SessionStore } from './services/sessions.js';
import { GuildLogger, LogLevel } from './services/logger.js';
import { textView } from './ui/views.js';

const config = loadConfig();

// Só precisamos do intent Guilds: o bot usa slash commands, não lê mensagens.
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

const guildConfig = new GuildConfigStore();
const ctx = {
  config,
  guildConfig,
  posts: new PostStore(),
  sessions: new SessionStore(),
  logger: new GuildLogger(client, guildConfig),
  movies: new MovieService({
    tmdb: config.tmdbApiKey ? new TmdbClient(config.tmdbApiKey) : null,
    omdb: config.omdbApiKey ? new OmdbClient(config.omdbApiKey) : null,
  }),
};

const byName = new Map(commands.map((c) => [c.data.name, c]));
const byPrefix = new Map(commands.filter((c) => c.componentPrefix).map((c) => [c.componentPrefix, c]));

client.once(Events.ClientReady, (c) => {
  console.log(`🤖 Logado como ${c.user.tag} em ${c.guilds.cache.size} servidor(es)`);
});

client.on(Events.GuildCreate, async (guild) => {
  console.log(`➕ Adicionado ao servidor ${guild.name} (${guild.id})`);
  await sendWelcome(guild).catch((err) => console.error('Falha ao enviar boas-vindas:', err.message));
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      await byName.get(interaction.commandName)?.execute(interaction, ctx);
    } else if (interaction.isMessageComponent()) {
      await byPrefix.get(interaction.customId.split(':')[0])?.handleComponent(interaction, ctx);
    }
  } catch (err) {
    console.error(err);
    await replyError(interaction, `❌ Algo deu errado: ${err.message}`);
    if (interaction.guildId) {
      await ctx.logger.log(interaction.guildId, {
        title: '❌ Erro',
        description: `\`${err.message}\``,
        level: LogLevel.error,
        user: interaction.user,
      });
    }
  }
});

async function replyError(interaction, message) {
  if (!interaction.isRepliable()) return;
  try {
    if (!interaction.deferred && !interaction.replied) {
      return await interaction.reply({ content: message, flags: MessageFlags.Ephemeral });
    }
    // Mensagens com Components V2 não aceitam "content"; tenta os dois formatos
    await interaction
      .editReply({ content: message, embeds: [], components: [] })
      .catch(() => interaction.editReply(textView(message)));
  } catch {
    /* interação expirada: nada a fazer */
  }
}

client.login(config.token);
