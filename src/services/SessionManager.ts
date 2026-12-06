import { randomBytes } from 'node:crypto';

export type Session<T extends object> = T & { readonly id: string; expiresAt: number };

/**
 * In-memory state for multi-step interactions (e.g. search → pick → publish).
 * The short ID fits in button custom_ids (100-character limit).
 * The default TTL matches Discord's interaction token lifetime (15 min).
 */
export class SessionManager<T extends object> {
  private readonly sessions = new Map<string, Session<T>>();

  constructor(private readonly ttlMs: number = 15 * 60 * 1000) {}

  create(data: T): Session<T> {
    this.sweep();
    const session: Session<T> = { ...data, id: randomBytes(5).toString('hex'), expiresAt: Date.now() + this.ttlMs };
    this.sessions.set(session.id, session);
    return session;
  }

  get(id: string | undefined): Session<T> | null {
    if (!id) return null;
    const session = this.sessions.get(id);
    if (!session || session.expiresAt < Date.now()) {
      this.sessions.delete(id);
      return null;
    }
    return session;
  }

  delete(id: string): void {
    this.sessions.delete(id);
  }

  get size(): number {
    return this.sessions.size;
  }

  private sweep(): void {
    const now = Date.now();
    for (const [id, s] of this.sessions) if (s.expiresAt < now) this.sessions.delete(id);
  }
}
