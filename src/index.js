import { Client, Events, GatewayIntentBits, MessageFlags } from 'discord.js';
import { loadConfig } from './config.js';
import { commands } from './commands/index.js';
import { OmdbClient } from './services/omdb.js';
import { PostStore } from './services/store.js';

const config = loadConfig();
const ctx = {
  config,
  omdb: new OmdbClient(config.omdbApiKey, { genreLanguage: config.genreLanguage }),
  store: new PostStore(),
};

const byName = new Map(commands.map((c) => [c.data.name, c]));

// Só precisamos do intent Guilds: o bot usa slash commands, não lê mensagens.
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, (c) => {
  console.log(`🤖 Logado como ${c.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      await byName.get(interaction.commandName)?.execute(interaction, ctx);
    } else if (interaction.isAutocomplete()) {
      await byName.get(interaction.commandName)?.autocomplete?.(interaction, ctx);
    } else if (interaction.isMessageComponent()) {
      const cmd = commands.find((c) => c.handlesComponent?.(interaction.customId));
      await cmd?.handleComponent(interaction, ctx);
    }
  } catch (err) {
    console.error(err);
    if (!interaction.isRepliable()) return;
    const message = { content: `❌ Erro: ${err.message}`, embeds: [], components: [] };
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(message).catch(() => {});
    } else {
      await interaction.reply({ ...message, flags: MessageFlags.Ephemeral }).catch(() => {});
    }
  }
});

client.login(config.token);
