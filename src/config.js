import 'dotenv/config';

const env = (name) => process.env[name]?.trim() || null;

function required(name) {
  const value = env(name);
  if (!value) throw new Error(`Variável de ambiente ${name} não definida (veja .env.example).`);
  return value;
}

export function loadConfig({ forDeploy = false } = {}) {
  const base = {
    token: required('DISCORD_TOKEN'),
    clientId: required('DISCORD_CLIENT_ID'),
    guildId: env('DISCORD_GUILD_ID'),
  };
  if (forDeploy) return base;

  const config = { ...base, tmdbApiKey: env('TMDB_API_KEY'), omdbApiKey: env('OMDB_API_KEY') };
  if (!config.tmdbApiKey && !config.omdbApiKey) {
    throw new Error('Defina TMDB_API_KEY e/ou OMDB_API_KEY no .env (veja .env.example).');
  }
  if (!config.tmdbApiKey) console.warn('⚠️ TMDB_API_KEY não definida: a busca só funcionará com títulos em inglês.');
  if (!config.omdbApiKey) console.warn('⚠️ OMDB_API_KEY não definida: os posts sairão sem a nota do IMDb.');
  return config;
}
