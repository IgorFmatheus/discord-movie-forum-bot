import { en } from './en.js';
import { DEFAULT_LOCALE, type Locale } from './locales.js';
import type { Messages } from './Messages.js';
import { ptBR } from './pt-BR.js';

export { DEFAULT_LOCALE, LOCALES, isLocale, type Locale } from './locales.js';
export type { Messages, MovieFormat } from './Messages.js';

const CATALOG: Readonly<Record<Locale, Messages>> = { 'pt-BR': ptBR, en };

/** The bot's texts in the given language. */
export function messages(locale: Locale = DEFAULT_LOCALE): Messages {
  return CATALOG[locale];
}
