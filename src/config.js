import 'dotenv/config';

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Variável de ambiente ${name} não definida (veja .env.example).`);
  return value;
}

export function loadConfig({ forDeploy = false } = {}) {
  const base = {
    token: required('DISCORD_TOKEN'),
    clientId: required('DISCORD_CLIENT_ID'),
    guildId: process.env.DISCORD_GUILD_ID?.trim() || null,
  };
  if (forDeploy) return base;

  return {
    ...base,
    forumChannelId: required('FORUM_CHANNEL_ID'),
    omdbApiKey: required('OMDB_API_KEY'),
    genreLanguage: process.env.GENRE_LANGUAGE?.trim() || 'pt',
  };
}
