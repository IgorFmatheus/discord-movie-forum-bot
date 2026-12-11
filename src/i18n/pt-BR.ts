import type { Messages } from './Messages.js';

/** IMDb genre names in Portuguese. */
const GENRES: Readonly<Record<string, string>> = {
  Action: 'Ação', Adventure: 'Aventura', Animation: 'Animação', Biography: 'Biografia',
  Comedy: 'Comédia', Crime: 'Crime', Documentary: 'Documentário', Drama: 'Drama',
  Family: 'Família', Fantasy: 'Fantasia', 'Film-Noir': 'Noir', History: 'História',
  Horror: 'Terror', Music: 'Música', Musical: 'Musical', Mystery: 'Mistério',
  Romance: 'Romance', 'Sci-Fi': 'Ficção científica', Short: 'Curta', Sport: 'Esporte',
  Thriller: 'Thriller', War: 'Guerra', Western: 'Faroeste',
};

export const ptBR: Messages = {
  languageName: 'Português (Brasil)',

  format: {
    tmdbLanguage: 'pt-BR',
    region: 'BR',
    date: (iso) => {
      const [y, m, d] = iso.split('-');
      return `${d}/${m}/${y}`;
    },
    certification: (cert) => (cert === 'L' ? 'Livre' : /^\d+$/.test(cert) ? `${cert} anos` : cert),
    genre: (g) => GENRES[g] ?? g,
  },

  common: {
    openThread: 'Abrir tópico',
    cancel: 'Cancelar',
    somethingWentWrong: (error) => `Algo deu errado: ${error}`,
    errorLogTitle: 'Erro',
    by: 'Por',
  },

  access: {
    roleRequired: (role) => `Você precisa do cargo ${role} para usar este comando.`,
  },

  movie: {
    forumNotSet: 'O fórum de filmes ainda não foi definido. Um administrador precisa usar `/setup`.',
    forumNotFound: 'O fórum de filmes não foi encontrado. Um administrador precisa usar `/setup`.',
    noResults: (query, year, englishOnly) =>
      `Nenhum filme encontrado para **${query}**${year ? ` (${year})` : ''}.` +
      `${englishOnly ? ' Use o título em inglês.' : ''} Tente outro título ou sem o ano.`,
    expired: 'Esta busca expirou. Use `/movie` novamente.',
    cancelled: 'Busca cancelada.',
    detailsFailed: 'Não consegui carregar os detalhes deste filme. Tente outro.',
    pickFirst: 'Escolha um filme primeiro.',
    announceFailed: 'Não consegui anunciar no chat de filmes. Verifique as permissões com `/setup`.',
    announceFailedLogTitle: 'Falha ao anunciar no chat de filmes',
    publishedLogTitle: (title, again) => `${again ? 'Filme publicado novamente' : 'Filme publicado'}: ${title}`,
    logThread: 'Tópico',
    logSearch: 'Busca',
  },

  search: {
    header: (query, count, page, pages) =>
      `## Resultados para "${query}"\n${count} filme(s) encontrado(s) · página ${page} de ${pages}`,
    hint: 'Clique em **Escolher** no filme que você procura.',
    pick: 'Escolher',
    previous: 'Anterior',
    next: 'Próxima',
    posterAlt: (title) => `Capa de ${title}`,
  },

  preview: {
    fields: {
      genre: 'Gênero',
      director: 'Direção',
      cast: 'Elenco',
      runtime: 'Duração',
      rating: 'Classificação',
      imdb: 'IMDb',
    },
    votes: (count) => `${count} votos`,
    alreadyPublished: (url) => `Este filme já tem um tópico no fórum: ${url}`,
    onlyModerators: 'Apenas moderadores podem publicar novamente.',
    publish: 'Publicar no fórum',
    viewThread: 'Ver tópico',
    publishAnyway: 'Publicar mesmo assim',
    back: 'Voltar',
  },

  published: (title) => `**${title}** foi publicado no fórum!`,

  forum: {
    announceAuthor: 'Novo filme no fórum',
    publishedBy: (name) => `Publicado por ${name}`,
    sourceImdb: 'Dados do IMDb',
    sourceTmdb: 'Dados do TMDB',
    auditReason: (key, tag) => `Filme ${key} publicado por ${tag}`,
  },

  setup: {
    title: (bot) => `## Configuração do ${bot}`,
    footer: '-# Escolha nos menus abaixo. Para limpar um item opcional, desmarque-o no menu.',
    notSet: 'não definido',
    channelNotFound: 'canal não encontrado (foi apagado?)',
    missingPermissions: (list) => `(faltam permissões: ${list})`,
    permissionLabels: {
      ViewChannel: 'Ver canal',
      SendMessages: 'Enviar mensagens / Criar posts',
      SendMessagesInThreads: 'Enviar mensagens em tópicos',
      CreatePublicThreads: 'Criar tópicos públicos',
      EmbedLinks: 'Inserir links',
      ReadMessageHistory: 'Ver histórico de mensagens',
    },
    slots: {
      forum: {
        label: 'Fórum de filmes',
        help: 'onde os tópicos dos filmes são criados (obrigatório)',
        placeholder: 'Escolha o fórum de filmes',
      },
      movies: {
        label: 'Chat de filmes',
        help: 'onde o bot anuncia cada filme novo (opcional)',
        placeholder: 'Escolha o chat padrão de filmes',
      },
      log: {
        label: 'Log dos administradores',
        help: 'registro de quem publicou o quê, mudanças e erros (opcional)',
        placeholder: 'Escolha o chat de log',
      },
    },
    role: {
      label: 'Cargo com acesso ao bot',
      help: 'quem pode usar `/movie`; sem cargo definido, todos podem. Quem pode Gerenciar servidor sempre pode.',
      placeholder: 'Escolha o cargo que pode usar o bot',
      everyone: 'todos os membros',
      notFound: 'cargo não encontrado (foi apagado?)',
    },
    language: {
      label: 'Idioma do bot',
      help: 'idioma das mensagens, dos dados dos filmes e dos posts',
      placeholder: 'Escolha o idioma do bot',
    },
    onlyManagers: 'Apenas quem pode **Gerenciar servidor** pode configurar o bot.',
    changedLogTitle: 'Configuração alterada',
    removed: 'removido',
  },

  welcome: {
    title: (bot) => `Olá! Eu sou o ${bot}`,
    body: [
      'Eu pesquiso filmes no **IMDb** e crio um tópico no fórum de filmes, sempre no mesmo modelo.',
      '',
      '**Para começar, um administrador precisa definir:**',
      '- o **fórum de filmes**, onde os tópicos são criados',
      '- o **chat de filmes**, onde anuncio cada filme novo',
      '- o **chat de log**, só para os administradores',
      '- o **cargo** que pode usar o bot (opcional)',
      '- o **idioma** do bot (português ou inglês)',
      '',
      'Clique no botão abaixo ou use `/setup`. Depois é só usar `/movie`!',
    ].join('\n'),
    button: 'Configurar o bot',
  },
};
