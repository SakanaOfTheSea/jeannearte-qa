import { test, expect } from './support/fixtures';

/**
 * A test of the suite's own safety net. Everything else relies on the write guard to keep
 * the run read-only, so the guard is checked every night like any other behaviour.
 */
test.describe('Write guard', () => {
  test('GUARD-01 a POST from the page is stopped before it leaves the browser, and recorded', async ({ site, page, blockedWrites }) => {
    await site.open();

    // Aimed at an address that does not exist on the site: even with a broken guard this
    // request could do no more than fetch a 404.
    const outcome = await page.evaluate(() =>
      fetch('/qa-write-guard-self-test', { method: 'POST', body: 'self-test' }).then(
        (response) => `sent, HTTP ${response.status}`,
        () => 'blocked',
      ),
    );

    expect(outcome).toBe('blocked');
    expect(blockedWrites).toHaveLength(1);
    expect(blockedWrites[0]).toMatch(/^POST .*\/qa-write-guard-self-test$/);

    // Recorded on purpose here. Emptied, so that the fixture's own "no blocked writes" check passes.
    blockedWrites.length = 0;
  });
});
