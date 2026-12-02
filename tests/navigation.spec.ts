import { test, expect } from './support/fixtures';
import { MAIN_PAGES } from './pages/site.page';
import { politeGet, politePause } from './support/pace';

test.describe('Navigation', () => {
  test('NAV-01 header links reach the menu, the blog and the booking form', async ({ home, page }) => {
    await home.open();

    await home.navLink('carte').click();
    await expect(page).toHaveURL(/\/massage$/);
    await expect(home.heading).toHaveText('Carte des massages');

    await home.navLink('blog').click();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(home.heading).toHaveText('Blog');

    await home.bookButton.click();
    await expect(page).toHaveURL(/\/booking$/);
    await expect(home.heading).toHaveText('Réserver un massage');
  });

  test('NAV-02 the logo leads back to the home page', async ({ carte, page }) => {
    await carte.open();
    await carte.brandLink.click();
    await expect(page).toHaveURL(/jeannearte\.be\/$|localhost[^/]*\/$/);
    await expect(page.locator('body')).toHaveAttribute('data-page', 'home');
  });

  test('NAV-03 footer links reach all five sections', async ({ home, page }) => {
    const targets = [
      { link: 'carte', url: /\/massage$/ },
      { link: 'book', url: /\/booking$/ },
      { link: 'voucher', url: /\/bon-cadeau$/ },
      { link: 'blog', url: /\/blog$/ },
      { link: 'account', url: /\/account$/ },
    ] as const;

    for (const target of targets) {
      await test.step(`footer → ${target.link}`, async () => {
        await home.open();
        await home.footerLink(target.link).click();
        await expect(page).toHaveURL(target.url);
        await home.ready();
        await expect(home.heading).toBeVisible();
      });
    }
  });

  test('NAV-04 every main page has its own title and exactly one main heading', async ({ site, page }) => {
    const titles: string[] = [];
    for (const { name, path } of MAIN_PAGES) {
      await test.step(name, async () => {
        const response = await site.open(undefined, path);
        expect(response?.status(), `${path} status`).toBe(200);
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('h1')).not.toBeEmpty();
        const title = await page.title();
        expect(title, `${path} title names the business`).toContain('Jeanne Arte');
        titles.push(title);
      });
    }
    expect(new Set(titles).size, 'page titles are unique').toBe(titles.length);
  });

  test('NAV-05 old .html addresses redirect permanently to the clean ones', async ({ request }) => {
    const moved = [
      { from: '/index.html', to: '/' },
      { from: '/massage.html', to: '/massage' },
      { from: '/blog.html', to: '/blog' },
      { from: '/bon-cadeau.html', to: '/bon-cadeau' },
      { from: '/account.html', to: '/account' },
    ];
    for (const { from, to } of moved) {
      const response = await politeGet(request, from, { maxRedirects: 0 });
      expect(response.status(), `${from} status`).toBe(301);
      expect(new URL(response.headers()['location']).pathname, `${from} target`).toBe(to);
    }
  });

  test('NAV-06 an old treatment address lands on that treatment in the menu', async ({ carte, page }) => {
    // /massage/<id> used to be a page of its own; links to it are still out there.
    await politePause();
    await page.goto('/massage/back-massage');
    await carte.ready();
    await expect(page).toHaveURL(/\/massage#back-massage$/);
    await expect(carte.dish('back-massage')).toBeInViewport();
    await expect(carte.details('back-massage')).toHaveAttribute('open', '');
  });

  test('NAV-07 an unknown address answers 404 and offers ways back', async ({ site, page }) => {
    const response = await site.open(undefined, '/cette-page-n-existe-pas');
    expect(response?.status()).toBe(404);
    await expect(site.heading).toHaveText('Page introuvable');
    const ways = page.getByRole('navigation', { name: 'Liens utiles' });
    await expect(ways.getByRole('link', { name: 'Accueil' })).toHaveAttribute('href', '/');
    await expect(ways.getByRole('link', { name: 'Carte des massages' })).toHaveAttribute('href', '/massage');
    await expect(ways.getByRole('link', { name: 'Réserver' })).toHaveAttribute('href', '/booking');
    // A missing page must not be indexed as content.
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  });

  test('NAV-08 "Réserver" on a menu item opens the form with that treatment chosen', async ({ carte, booking, page }) => {
    await carte.open();
    await carte.bookLink('leg-massage').click();
    await expect(page).toHaveURL(/\/booking\?soin=leg-massage$/);
    await booking.ready();
    await expect(booking.treatmentInput('leg-massage')).toBeChecked();
    await expect(booking.billTreatment).toContainText('Massage des jambes');
  });

  test('NAV-09 a treatment on the home card opens that item of the menu', async ({ home, carte, page }) => {
    await home.open();
    await home.menuItemLink('face-neck').click();
    await expect(page).toHaveURL(/\/massage#face-neck$/);
    await carte.ready();
    await expect(carte.dish('face-neck')).toBeInViewport();
    await expect(carte.details('face-neck')).toHaveAttribute('open', '');
  });

  test('NAV-10 the blog list opens an article, and the article leads back', async ({ blog, page }) => {
    await blog.open();
    await expect(blog.articleLinks.first()).toBeVisible();
    const first = blog.articleLinks.first();
    const title = (await first.textContent())?.trim() ?? '';
    const href = await first.getAttribute('href');

    await first.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(blog.articleTitle).toHaveText(title);

    await blog.backToList.click();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(blog.heading).toHaveText('Blog');
  });
});

/**
 * Defects that are reported and not yet fixed. test.fail() means "this is expected to
 * fail": the run stays green while the bug is open, and turns RED the day the bug is
 * fixed, which is the reminder to delete the marker and keep the test as a regression
 * check. The bug reports are in docs/bug-reports/.
 */
test.describe('Navigation: known defects', () => {
  test('NAV-11 the www address leads to the site', async ({ request, baseURL }) => {
    test.skip(new URL(baseURL!).hostname !== 'jeannearte.be', 'only meaningful against the live domain');
    test.fail(true, 'BUG-001: the certificate does not cover www.jeannearte.be, and plain HTTP shows the host\'s default page');

    await politePause();
    const secure = await request.get('https://www.jeannearte.be/');
    expect(secure.status()).toBe(200);
    expect(new URL(secure.url()).hostname, 'www redirects to the main address').toBe('jeannearte.be');
  });
});

/**
 * Defects that were fixed. The marker is gone and the test stays under its own number,
 * so the bug cannot come back unnoticed, and the report says which bug came back.
 */
test.describe('Navigation: fixed defects', () => {
  // BUG-002, fixed on 2 December 2026. The address is also in the list NAV-05 checks.
  test('NAV-12 /account.html redirects to /account like every other old address', async ({ request }) => {
    const response = await politeGet(request, '/account.html', { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(new URL(response.headers()['location']).pathname).toBe('/account');
  });
});
