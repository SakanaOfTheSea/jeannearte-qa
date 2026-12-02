import type { APIRequestContext, APIResponse } from '@playwright/test';

/**
 * Polite pace against a small production site on shared hosting.
 *
 * This is a rate limit, not a way of waiting for the page: tests never sleep to
 * "let things settle", they wait for a condition. The pause only guarantees a minimum
 * gap between two requests the suite itself starts (page loads and link checks).
 * It works as module state because the suite runs in a single worker.
 *
 * Why 1.5 s: the first full run of this suite spaced its requests 0.4 s apart and the
 * host answered some of them "429 Too Many Requests". The server was right and the
 * suite was wrong, so the suite slowed down, and it now also backs off when told to.
 */
const MIN_GAP_MS = Number(process.env.PACE_MS ?? 1500);
const MAX_RETRIES_ON_429 = 2;

let last = 0;

export async function politePause(): Promise<void> {
  const wait = last + MIN_GAP_MS - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  last = Date.now();
}

/** What to do when the server says "too many requests": wait as long as it asks, or longer each time. */
export async function backOff(attempt: number, retryAfter?: string): Promise<void> {
  const asked = Number(retryAfter);
  const seconds = Number.isFinite(asked) && asked > 0 ? Math.min(asked, 30) : 10 * (attempt + 1);
  await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
  last = Date.now();
}

export const canRetry = (attempt: number): boolean => attempt < MAX_RETRIES_ON_429;

/** A paced GET that backs off on 429. A final 429 is returned as it is: "could not check" must not read as "works". */
export async function politeGet(
  request: APIRequestContext,
  url: string,
  options: { maxRedirects?: number } = {},
): Promise<APIResponse> {
  for (let attempt = 0; ; attempt++) {
    await politePause();
    const response = await request.get(url, options);
    if (response.status() !== 429 || !canRetry(attempt)) return response;
    await backOff(attempt, response.headers()['retry-after']);
  }
}
