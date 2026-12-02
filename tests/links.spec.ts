import type { ConsoleMessage, Request, Response } from '@playwright/test';
import { test, expect } from './support/fixtures';
import { MAIN_PAGES } from './pages/site.page';
import { politeGet } from './support/pace';

/**
 * Broken links, broken images and pages that load with errors.
 *
 * Internal links are followed one level deep from the main pages and each address is
 * requested once, one at a time. Links that leave the site (WhatsApp, Google Maps) are
 * NOT requested: hammering a third party from CI proves little and gets the runner
 * blocked. Their form is checked instead, in content.spec.ts (CONT-08, CONT-09).
 */
test.describe('Links, images and page health', () => {
  test('LINK-01 every internal link on the main pages leads to a page that exists', async ({ site, page, request, baseURL }) => {
    test.slow();
    const origin = new URL(baseURL!).origin;
    const foundOn = new Map<string, string>(); // address → first page it was seen on

    for (const { path } of MAIN_PAGES) {
      await site.open(undefined, path);
      const hrefs = await page.locator('a[href]').evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).href));
      for (const href of hrefs) {
        const url = new URL(href);
        if (url.origin !== origin) continue; // tel:, mailto:, WhatsApp, Maps
        // One request per document: "#contact" is a place on a page, and "?lang=nl" or
        // "?soin=back-massage" are the same file opened with a setting.
        const address = url.pathname;
        if (!foundOn.has(address)) foundOn.set(address, path);
      }
    }
    expect(foundOn.size, 'internal links collected').toBeGreaterThan(8);

    const broken: string[] = [];
    for (const [address, source] of foundOn) {
      const response = await politeGet(request, address);
      if (response.status() !== 200) broken.push(`${address} → ${response.status()} (linked from ${source})`);
    }
    expect(broken, 'links that do not answer 200').toEqual([]);
  });

  test('LINK-02 a link to a part of a page points at something that is there', async ({ site, page }) => {
    // "#contact", "#prep", "/massage#back-massage": the page exists, but does the spot?
    const missing: string[] = [];
    const targets = new Map<string, Set<string>>(); // path → fragments linked to it, from any main page

    for (const { path } of MAIN_PAGES) {
      await site.open(undefined, path);
      const links = await page.locator('a[href*="#"]').evaluateAll((as) =>
        as.map((a) => ({ path: new URL((a as HTMLAnchorElement).href).pathname, hash: new URL((a as HTMLAnchorElement).href).hash.slice(1), same: (a as HTMLAnchorElement).origin === location.origin })),
      );
      for (const link of links) {
        if (!link.same || !link.hash) continue;
        if (!targets.has(link.path)) targets.set(link.path, new Set());
        targets.get(link.path)!.add(link.hash);
      }
    }

    for (const [path, fragments] of targets) {
      await site.open(undefined, path);
      for (const fragment of fragments) {
        if ((await page.locator(`[id="${fragment}"]`).count()) === 0) missing.push(`${path}#${fragment}`);
      }
    }
    expect(missing, 'fragment links with no matching element').toEqual([]);
  });

  test('LINK-03 every image on the main pages loads', async ({ site, page, request }) => {
    test.slow();
    const broken: string[] = [];
    const checked = new Set<string>();

    for (const { path } of MAIN_PAGES) {
      await site.open(undefined, path);
      // Images are lazy: some only load when scrolled to, some sit in a closed
      // "En savoir plus". Asking the browser would say "not loaded" for both, so each
      // image address is requested directly instead, including every size in srcset.
      const sources = await page.locator('img').evaluateAll((imgs) =>
        imgs.flatMap((img) => {
          const el = img as HTMLImageElement;
          const fromSet = (el.getAttribute('srcset') ?? '').split(',').map((part) => part.trim().split(/\s+/)[0]).filter(Boolean);
          return [el.getAttribute('src') ?? '', ...fromSet].filter(Boolean).map((src) => new URL(src, location.href).href);
        }),
      );
      for (const src of sources) {
        if (checked.has(src)) continue;
        checked.add(src);
        const response = await politeGet(request, src);
        const type = response.headers()['content-type'] ?? '';
        if (response.status() !== 200 || !type.startsWith('image/')) {
          broken.push(`${src} → ${response.status()} ${type} (on ${path})`);
        }
      }
    }
    expect(checked.size, 'images checked').toBeGreaterThan(5);
    expect(broken, 'images that do not load').toEqual([]);
  });

  test('LINK-04 images that carry meaning have a text alternative', async ({ site, page }) => {
    const unlabeled: string[] = [];
    for (const { path } of MAIN_PAGES) {
      await site.open(undefined, path);
      // alt="" is right for decoration and for a picture inside a link that already has
      // text. An <img> with NO alt attribute is always wrong: a screen reader then reads
      // the file name.
      const missing = await page.locator('img:not([alt])').evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).src));
      unlabeled.push(...missing.map((src) => `${src} (on ${path})`));
    }
    expect(unlabeled, 'images without an alt attribute').toEqual([]);
  });

  for (const { name, path } of MAIN_PAGES) {
    test(`LINK-05 ${name}: loads without script errors or failed requests`, async ({ site, page }) => {
      const problems: string[] = [];
      page.on('console', (message: ConsoleMessage) => {
        if (message.type() === 'error') problems.push(`console error: ${message.text()}`);
      });
      page.on('pageerror', (error: Error) => problems.push(`uncaught error: ${error.message}`));
      page.on('requestfailed', (request: Request) => problems.push(`request failed: ${request.url()} (${request.failure()?.errorText})`));
      page.on('response', (response: Response) => {
        if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
      });

      await site.open(undefined, path);
      // Scroll to the end so that lazy images and below-the-fold scripts get their turn.
      await site.footer.scrollIntoViewIfNeeded();
      await expect(site.footer).toBeInViewport();
      await page.waitForLoadState('networkidle');

      expect(problems, `problems while loading ${path}`).toEqual([]);
    });
  }

  test('LINK-07 the picture shown when a page is shared in a messenger exists', async ({ site, page, request }) => {
    // Most visitors arrive from a link sent on WhatsApp or Telegram; the preview card is the first impression.
    const previews = new Map<string, string>();
    for (const { path } of MAIN_PAGES) {
      await site.open(undefined, path);
      const image = await page.locator('meta[property="og:image"]').getAttribute('content');
      expect(image, `${path} declares a preview image`).toBeTruthy();
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /\S/);
      if (!previews.has(image!)) previews.set(image!, path);
    }
    for (const [image, path] of previews) {
      const response = await politeGet(request, image);
      expect(response.status(), `${image} (preview of ${path})`).toBe(200);
      expect(response.headers()['content-type']).toMatch(/^image\//);
    }
  });

  test('LINK-06 every page listed in the sitemap exists', async ({ request }) => {
    const sitemap = await politeGet(request, '/sitemap.xml');
    expect(sitemap.status()).toBe(200);
    expect(sitemap.headers()['content-type']).toContain('xml');

    const locations = [...(await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1].replace(/&amp;/g, '&')));
    expect(locations.length, 'addresses in the sitemap').toBeGreaterThan(0);

    // Each page is listed once per language; the language versions are one document.
    const paths = [...new Set(locations.map((u) => u.pathname))];
    for (const { path } of MAIN_PAGES) {
      expect(paths, `sitemap lists ${path}`).toContain(path);
    }

    const broken: string[] = [];
    for (const path of paths) {
      const response = await politeGet(request, path, { maxRedirects: 0 });
      // A sitemap must list final addresses: a redirect here is a defect too.
      if (response.status() !== 200) broken.push(`${path} → ${response.status()}`);
    }
    expect(broken, 'sitemap addresses that do not answer 200').toEqual([]);
  });
});
