import { log } from './logger.js';

const USER_AGENT =
  'Mozilla/5.0 (compatible; DedaloStakeholders/1.0; +https://github.com/DedaloApps/Stakeholders)';

const MIN_DELAY_MS = 2000;
let lastRequestTime = 0;

interface FetchOptions {
  timeout?: number;
  retries?: number;
  delay?: number;
}

async function respectRateLimit(delayMs: number): Promise<void> {
  const now = Date.now();
  const elapsed = now - lastRequestTime;
  if (elapsed < delayMs) {
    await new Promise((resolve) => setTimeout(resolve, delayMs - elapsed));
  }
  lastRequestTime = Date.now();
}

export async function fetchWithRetry(
  url: string,
  options?: FetchOptions
): Promise<string> {
  const timeout = options?.timeout ?? 30_000;
  const retries = options?.retries ?? 3;
  const delay = Math.max(options?.delay ?? MIN_DELAY_MS, MIN_DELAY_MS);

  for (let attempt = 1; attempt <= retries; attempt++) {
    await respectRateLimit(delay);

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: controller.signal,
      });

      clearTimeout(timer);

      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After');
        const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : delay * attempt;
        log.warn(`429 Too Many Requests for ${url}, waiting ${waitMs}ms`);
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        continue;
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${url}`);
      }

      return await response.text();
    } catch (err) {
      if (attempt === retries) throw err;
      const backoff = delay * Math.pow(2, attempt - 1);
      log.warn(`Attempt ${attempt}/${retries} failed for ${url}, retrying in ${backoff}ms`);
      await new Promise((resolve) => setTimeout(resolve, backoff));
    }
  }

  throw new Error(`All ${retries} attempts failed for ${url}`);
}

export async function fetchJSON<T>(url: string, options?: FetchOptions): Promise<T> {
  const text = await fetchWithRetry(url, options);
  return JSON.parse(text) as T;
}
