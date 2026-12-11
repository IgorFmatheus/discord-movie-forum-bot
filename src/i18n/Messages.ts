import type { PermissionsString } from 'discord.js';

/** Fields shown in the movie preview and in the announcement. */
export interface MovieFieldLabels {
  genre: string;
  director: string;
  cast: string;
  runtime: string;
  rating: string;
  imdb: string;
}

/** A configurable channel in the setup panel. */
export interface SlotTexts {
  label: string;
  help: string;
  placeholder: string;
}

/**
 * How movie data is fetched and formatted for a language: TMDB language and
 * region (age ratings are per country), dates, age ratings and genre names.
 */
export interface MovieFormat {
  /** TMDB `language` parameter (titles, plot and genres come in this language). */
  tmdbLanguage: string;
  /** Country whose release dates and age rating are used. */
  region: string;
  /** `1973-12-26` → localized date. */
  date(iso: string): string;
  /** Raw age rating from TMDB (e.g. `18`, `L`, `R`) → display text. */
  certification(cert: string): string;
  /** IMDb (English) genre name → localized name. */
  genre(imdbGenre: string): string;
}

/**
 * Every user-facing text of the bot. Each language implements this interface,
 * so a missing translation is a compile error.
 */
export interface Messages {
  /** Name of the language in itself, shown in the language picker. */
  languageName: string;
  format: MovieFormat;

  common: {
    openThread: string;
    cancel: string;
    somethingWentWrong(error: string): string;
    errorLogTitle: string;
    /** Labels used in admin log entries. */
    by: string;
  };

  access: {
    roleRequired(roleMention: string): string;
  };

  movie: {
    forumNotSet: string;
    forumNotFound: string;
    noResults(query: string, year: number | undefined, englishOnly: boolean): string;
    expired: string;
    cancelled: string;
    detailsFailed: string;
    pickFirst: string;
    announceFailed: string;
    announceFailedLogTitle: string;
    publishedLogTitle(title: string, again: boolean): string;
    logThread: string;
    logSearch: string;
  };

  search: {
    header(query: string, count: number, page: number, pages: number): string;
    hint: string;
    pick: string;
    previous: string;
    next: string;
    posterAlt(title: string): string;
  };

  preview: {
    fields: MovieFieldLabels;
    votes(count: string): string;
    alreadyPublished(url: string): string;
    onlyModerators: string;
    publish: string;
    viewThread: string;
    publishAnyway: string;
    back: string;
  };

  published(title: string): string;

  forum: {
    announceAuthor: string;
    publishedBy(name: string): string;
    sourceImdb: string;
    sourceTmdb: string;
    auditReason(movieKey: string, userTag: string): string;
  };

  setup: {
    title(botName: string): string;
    footer: string;
    notSet: string;
    channelNotFound: string;
    missingPermissions(list: string): string;
    permissionLabels: Partial<Record<PermissionsString, string>>;
    slots: { forum: SlotTexts; movies: SlotTexts; log: SlotTexts };
    role: SlotTexts & { everyone: string; notFound: string };
    language: SlotTexts;
    onlyManagers: string;
    changedLogTitle: string;
    removed: string;
  };

  welcome: {
    title(botName: string): string;
    body: string;
    button: string;
  };
}
