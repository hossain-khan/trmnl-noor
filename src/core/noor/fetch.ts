export class UpstreamError extends Error {
  readonly status: number;
  readonly url: string;

  constructor(message: string, status: number, url: string) {
    super(message);
    this.name = 'UpstreamError';
    this.status = status;
    this.url = url;
  }
}

export interface UpstreamFetchOptions {
  timeoutMs?: number;
  userAgent?: string;
  headers?: Record<string, string>;
  retries?: number;
}

const DEFAULT_TIMEOUT_MS = 4500;
const DEFAULT_USER_AGENT = 'trmnl-proxy-gateway/1.0 (+https://api.trmnl.us)';

/**
 * Standardized upstream JSON fetch with timeout, User-Agent, and optional 5xx retry.
 */
export async function upstreamFetchJson<T>(
  url: string,
  options: UpstreamFetchOptions = {},
): Promise<T> {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    userAgent = DEFAULT_USER_AGENT,
    headers = {},
    retries = 0,
  } = options;

  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': userAgent,
          ...headers,
        },
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (!response.ok) {
        const err = new UpstreamError(
          `Upstream returned HTTP ${response.status}`,
          response.status,
          url,
        );
        if (response.status >= 500 && attempt < retries) {
          lastError = err;
          continue;
        }
        throw err;
      }

      return (await response.json()) as T;
    } catch (error) {
      lastError = error;
      if (error instanceof UpstreamError && error.status < 500) {
        throw error;
      }
      if (attempt === retries) {
        throw error;
      }
    }
  }

  throw lastError;
}
