import { test as base, expect } from '@playwright/test';
import { BlogPage } from '../pages/blog.page';
import { BookingPage } from '../pages/booking.page';
import { CartePage } from '../pages/carte.page';
import { HomePage } from '../pages/home.page';
import { SitePage } from '../pages/site.page';
import { VoucherPage } from '../pages/voucher.page';

type Fixtures = {
  /** Requests the guard stopped. Empty in every passing test. */
  blockedWrites: string[];
  site: SitePage;
  home: HomePage;
  carte: CartePage;
  booking: BookingPage;
  voucher: VoucherPage;
  blog: BlogPage;
};

/**
 * The suite runs against production, so "read-only" is enforced, not just promised.
 *
 * On this site every read is a GET and every action that changes something (a booking,
 * a contact message, a voucher request, a review, a sign-in) is a POST. The guard aborts
 * any request that is not GET/HEAD before it leaves the browser, and the test then
 * FAILS: either a test did something it must not, or the site sent a write that its own
 * validation should have stopped. Both are worth a red build.
 */
export const test = base.extend<Fixtures>({
  blockedWrites: async ({}, use) => {
    await use([]);
  },

  context: async ({ context, blockedWrites }, use) => {
    await context.route('**/*', async (route) => {
      const request = route.request();
      const method = request.method();
      if (method === 'GET' || method === 'HEAD') return route.continue();
      blockedWrites.push(`${method} ${request.url()}`);
      return route.abort('blockedbyclient');
    });
    await use(context);
    expect(blockedWrites, 'read-only suite: no write request may be sent to the site').toEqual([]);
  },

  site: async ({ page }, use) => use(new SitePage(page)),
  home: async ({ page }, use) => use(new HomePage(page)),
  carte: async ({ page }, use) => use(new CartePage(page)),
  booking: async ({ page }, use) => use(new BookingPage(page)),
  voucher: async ({ page }, use) => use(new VoucherPage(page)),
  blog: async ({ page }, use) => use(new BlogPage(page)),
});

export { expect };
