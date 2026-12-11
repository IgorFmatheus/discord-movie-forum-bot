import { messages, type Messages } from '../i18n/index.js';

/**
 * Error whose message is meant for the end user (e.g. channel not configured).
 * It holds a function of the guild's `Messages`, so it is shown in the guild's
 * language. Other errors are shown to the user as a generic message.
 */
export class UserFacingError extends Error {
  constructor(readonly describe: (t: Messages) => string) {
    super(describe(messages('en')));
    this.name = 'UserFacingError';
  }
}
