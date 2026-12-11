/** Languages the bot can speak. Values follow Discord's locale codes. */
export const LOCALES = ['pt-BR', 'en'] as const;

export type Locale = (typeof LOCALES)[number];

/** Used when a guild has not chosen a language (keeps the original behavior). */
export const DEFAULT_LOCALE: Locale = 'pt-BR';

export function isLocale(value: unknown): value is Locale {
  return LOCALES.includes(value as Locale);
}
