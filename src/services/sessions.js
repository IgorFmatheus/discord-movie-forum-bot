import { randomBytes } from 'node:crypto';

/**
 * Guarda em memória o estado de cada busca (resultados, página, filme escolhido)
 * para que os botões possam usar um ID curto no custom_id (limite de 100 caracteres).
 * Expira junto com o token da interação do Discord (15 min).
 */
export class SessionStore {
  #sessions = new Map();

  constructor(ttlMs = 15 * 60 * 1000) {
    this.ttlMs = ttlMs;
  }

  create(data) {
    this.#sweep();
    const id = randomBytes(5).toString('hex');
    const session = { id, ...data, expiresAt: Date.now() + this.ttlMs };
    this.#sessions.set(id, session);
    return session;
  }

  get(id) {
    const s = this.#sessions.get(id);
    if (!s || s.expiresAt < Date.now()) {
      this.#sessions.delete(id);
      return null;
    }
    return s;
  }

  delete(id) {
    this.#sessions.delete(id);
  }

  #sweep() {
    const now = Date.now();
    for (const [id, s] of this.#sessions) if (s.expiresAt < now) this.#sessions.delete(id);
  }
}
