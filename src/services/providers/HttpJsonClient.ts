export type FetchFn = typeof fetch;

export interface HttpClientOptions {
  /** Allows injecting a fake fetch in tests. */
  fetchImpl?: FetchFn;
  timeoutMs?: number;
}

/** Error from an external API (non-2xx HTTP status). */
export class HttpError extends Error {
  constructor(
    readonly service: string,
    readonly status: number,
  ) {
    super(`${service} responded with HTTP ${status}`);
    this.name = 'HttpError';
  }
}

/** Base for JSON API clients: timeout, error handling and injectable fetch. */
export abstract class HttpJsonClient {
  protected readonly fetchImpl: FetchFn;
  protected readonly timeoutMs: number;

  protected constructor(
    protected readonly serviceName: string,
    { fetchImpl = fetch, timeoutMs = 8000 }: HttpClientOptions = {},
  ) {
    this.fetchImpl = fetchImpl;
    this.timeoutMs = timeoutMs;
  }

  /** Performs a GET and returns the JSON; `null` on 404. */
  protected async getJson<T>(url: URL, headers: Record<string, string> = {}): Promise<T | null> {
    const res = await this.fetchImpl(url, {
      headers: { accept: 'application/json', ...headers },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new HttpError(this.serviceName, res.status);
    return (await res.json()) as T;
  }
}
