/**
 * Error whose message is meant for the end user (e.g. channel not configured).
 * Other errors are shown to the user as a generic message.
 */
export class UserFacingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserFacingError';
  }
}
