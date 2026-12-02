import { defineConfig, devices } from '@playwright/test';

/**
 * The suite runs against PRODUCTION (https://jeannearte.be), with the owner's consent.
 * Everything here is set up for that: one worker, no parallelism, a pause between page
 * loads (tests/support/pace.ts) and a guard that aborts every non-GET request
 * (tests/support/fixtures.ts). BASE_URL lets the same suite run against a local copy.
 */
const baseURL = process.env.BASE_URL ?? 'https://jeannearte.be';

// Appended to the normal browser user agent so these visits can be told apart in the
// server log. It must not contain "bot", "crawl" or "preview": the site serves French
// to anything that looks like a crawler, which would hide the language tests' subject.
const UA_TAG = ' jeannearte-qa (+https://github.com/SakanaOfTheSea/jeannearte-qa)';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  // One retry on CI only: the subject is a live site reached over the internet, and a
  // retried test is still shown as "flaky" in the report rather than hidden.
  retries: process.env.CI ? 1 : 0,
  // Generous, because the suite deliberately pauses between requests (tests/support/pace.ts).
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI
    ? [['github'], ['list'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    locale: 'fr-BE',
    timezoneId: 'Europe/Brussels',
    serviceWorkers: 'block',
    navigationTimeout: 30_000,
    actionTimeout: 10_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'desktop',
      testIgnore: /mobile\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        userAgent: devices['Desktop Chrome'].userAgent + UA_TAG,
      },
    },
    {
      name: 'mobile',
      testMatch: /mobile\.spec\.ts/,
      use: {
        ...devices['Pixel 7'],
        userAgent: devices['Pixel 7'].userAgent + UA_TAG,
      },
    },
  ],
});
