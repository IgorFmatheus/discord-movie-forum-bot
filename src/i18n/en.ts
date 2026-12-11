import type { Messages } from './Messages.js';

const DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export const en: Messages = {
  languageName: 'English',

  format: {
    tmdbLanguage: 'en-US',
    region: 'US',
    date: (iso) => {
      const date = new Date(`${iso}T00:00:00Z`);
      return Number.isNaN(date.getTime()) ? iso : DATE.format(date);
    },
    certification: (cert) => cert,
    genre: (g) => g,
  },

  common: {
    openThread: 'Open thread',
    cancel: 'Cancel',
    somethingWentWrong: (error) => `Something went wrong: ${error}`,
    errorLogTitle: 'Error',
    by: 'By',
  },

  access: {
    roleRequired: (role) => `You need the ${role} role to use this command.`,
  },

  movie: {
    forumNotSet: 'The movie forum has not been set yet. An admin needs to run `/setup`.',
    forumNotFound: 'The movie forum could not be found. An admin needs to run `/setup`.',
    noResults: (query, year, englishOnly) =>
      `No movies found for **${query}**${year ? ` (${year})` : ''}.` +
      `${englishOnly ? ' Use the English title.' : ''} Try another title or remove the year.`,
    expired: 'This search has expired. Run `/movie` again.',
    cancelled: 'Search cancelled.',
    detailsFailed: 'Could not load the details of this movie. Try another one.',
    pickFirst: 'Pick a movie first.',
    announceFailed: 'Could not announce it in the movie channel. Check the permissions with `/setup`.',
    announceFailedLogTitle: 'Failed to announce in the movie channel',
    publishedLogTitle: (title, again) => `${again ? 'Movie published again' : 'Movie published'}: ${title}`,
    logThread: 'Thread',
    logSearch: 'Search',
  },

  search: {
    header: (query, count, page, pages) =>
      `## Results for "${query}"\n${count} movie(s) found · page ${page} of ${pages}`,
    hint: 'Click **Pick** on the movie you are looking for.',
    pick: 'Pick',
    previous: 'Previous',
    next: 'Next',
    posterAlt: (title) => `Poster of ${title}`,
  },

  preview: {
    fields: {
      genre: 'Genre',
      director: 'Director',
      cast: 'Cast',
      runtime: 'Runtime',
      rating: 'Rated',
      imdb: 'IMDb',
    },
    votes: (count) => `${count} votes`,
    alreadyPublished: (url) => `This movie already has a thread in the forum: ${url}`,
    onlyModerators: 'Only moderators can publish it again.',
    publish: 'Publish to the forum',
    viewThread: 'View thread',
    publishAnyway: 'Publish anyway',
    back: 'Back',
  },

  published: (title) => `**${title}** was published to the forum!`,

  forum: {
    announceAuthor: 'New movie in the forum',
    publishedBy: (name) => `Published by ${name}`,
    sourceImdb: 'Data from IMDb',
    sourceTmdb: 'Data from TMDB',
    auditReason: (key, tag) => `Movie ${key} published by ${tag}`,
  },

  setup: {
    title: (bot) => `## ${bot} settings`,
    footer: '-# Choose in the menus below. To clear an optional item, deselect it in the menu.',
    notSet: 'not set',
    channelNotFound: 'channel not found (was it deleted?)',
    missingPermissions: (list) => `(missing permissions: ${list})`,
    permissionLabels: {
      ViewChannel: 'View Channel',
      SendMessages: 'Send Messages / Create Posts',
      SendMessagesInThreads: 'Send Messages in Threads',
      CreatePublicThreads: 'Create Public Threads',
      EmbedLinks: 'Embed Links',
      ReadMessageHistory: 'Read Message History',
    },
    slots: {
      forum: {
        label: 'Movie forum',
        help: 'where movie threads are created (required)',
        placeholder: 'Choose the movie forum',
      },
      movies: {
        label: 'Movie channel',
        help: 'where the bot announces each new movie (optional)',
        placeholder: 'Choose the movie channel',
      },
      log: {
        label: 'Admin log',
        help: 'who published what, changes and errors (optional)',
        placeholder: 'Choose the log channel',
      },
    },
    role: {
      label: 'Role allowed to use the bot',
      help: 'who can use `/movie`; when unset, everyone can. Members who can Manage Server always can.',
      placeholder: 'Choose the role that can use the bot',
      everyone: 'all members',
      notFound: 'role not found (was it deleted?)',
    },
    language: {
      label: 'Bot language',
      help: 'language of the messages, the movie data and the posts',
      placeholder: 'Choose the bot language',
    },
    onlyManagers: 'Only members who can **Manage Server** can configure the bot.',
    changedLogTitle: 'Settings changed',
    removed: 'removed',
  },

  welcome: {
    title: (bot) => `Hi! I'm ${bot}`,
    body: [
      'I search movies on **IMDb** and create a thread in the movie forum, always from the same template.',
      '',
      '**To get started, an admin needs to set:**',
      '- the **movie forum**, where threads are created',
      '- the **movie channel**, where I announce each new movie',
      '- the **log channel**, for admins only',
      '- the **role** allowed to use the bot (optional)',
      '- the bot **language** (Portuguese or English)',
      '',
      'Click the button below or run `/setup`. Then just use `/movie`!',
    ].join('\n'),
    button: 'Configure the bot',
  },
};
