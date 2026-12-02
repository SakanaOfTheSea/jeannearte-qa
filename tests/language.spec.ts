import { test, expect } from './support/fixtures';
import { HomePage } from './pages/home.page';
import { LANGS, MAIN_PAGES, htmlLang, type Lang } from './pages/site.page';
import { clean } from './support/text';

/** The home page's main call to action in each language: enough to tell the languages apart. */
const BOOK_LABEL: Record<Lang, string> = {
  fr: 'Réserver',
  nl: 'Reserveren',
  en: 'Book',
  ru: 'Записаться',
  ua: 'Записатися',
};

test.describe('Languages', () => {
  for (const lang of LANGS) {
    test(`LANG-01 ${lang}: the address ?lang=${lang} shows the page in that language`, async ({ home, page }) => {
      await home.open(lang);
      await expect(home.html).toHaveAttribute('lang', htmlLang(lang));
      await expect(home.bookButton).toHaveText(BOOK_LABEL[lang]);
      // The picker shows the current language and marks it for assistive technology.
      await expect(home.languagePicker.locator('summary')).toContainText(lang.toUpperCase());
      await expect(home.languagePicker.locator(`a[data-lang="${lang}"]`)).toHaveAttribute('aria-current', 'true');
      // The browser tab title is translated too (French is the default it starts from).
      if (lang !== 'fr') {
        await expect(page).not.toHaveTitle('Jeanne Arte — Massages relaxants à Walhain (Brabant wallon)');
      }
    });
  }

  test('LANG-02 switching language in the header translates in place and keeps the page', async ({ carte, page }) => {
    await carte.open();
    await expect(carte.heading).toHaveText('Carte des massages');

    await carte.switchLanguage('en');
    await expect(page).toHaveURL(/\/massage\?lang=en$/);
    await expect(carte.heading).not.toHaveText('Carte des massages');
    await expect(carte.bookButton).toHaveText(BOOK_LABEL.en);

    await carte.switchLanguage('fr');
    await expect(carte.heading).toHaveText('Carte des massages');
  });

  test('LANG-03 the chosen language is kept on the next page', async ({ home, page }) => {
    await home.open();
    await home.switchLanguage('nl');
    await home.navLink('carte').click();
    await expect(page).toHaveURL(/\/massage/);
    await home.ready();
    await expect(home.html).toHaveAttribute('lang', 'nl');
    await expect(home.bookButton).toHaveText(BOOK_LABEL.nl);
  });

  const browserLanguages: { locale: string; expected: Lang; why: string }[] = [
    { locale: 'nl-BE', expected: 'nl', why: 'a supported language' },
    { locale: 'uk-UA', expected: 'ua', why: 'browser code "uk" maps to the site\'s "ua"' },
    { locale: 'de-DE', expected: 'fr', why: 'an unsupported language falls back to French' },
  ];
  for (const { locale, expected, why } of browserLanguages) {
    test(`LANG-04 a first visit with a ${locale} browser starts in "${expected}" (${why})`, async ({ browser, userAgent, viewport, blockedWrites }) => {
      // A fresh context, because the browser language is fixed when a context is created.
      // It gets the same tagged user agent and the same write guard as every other test.
      const context = await browser.newContext({ locale, userAgent, viewport, serviceWorkers: 'block' });
      await context.route('**/*', (route) => {
        const method = route.request().method();
        if (method === 'GET' || method === 'HEAD') return route.continue();
        blockedWrites.push(`${method} ${route.request().url()}`);
        return route.abort('blockedbyclient');
      });
      const home = new HomePage(await context.newPage());
      await home.open();
      await expect(home.html).toHaveAttribute('lang', htmlLang(expected));
      await expect(home.bookButton).toHaveText(BOOK_LABEL[expected]);
      await context.close();
      expect(blockedWrites).toEqual([]);
    });
  }

  test('LANG-05 every main page announces its five language versions to search engines', async ({ site, page }) => {
    for (const { name, path } of MAIN_PAGES) {
      await test.step(name, async () => {
        await site.open(undefined, path);
        const alternates = await page
          .locator('link[rel="alternate"][hreflang]')
          .evaluateAll((links) =>
            Object.fromEntries(links.map((l) => [l.getAttribute('hreflang'), new URL((l as HTMLLinkElement).href).search])),
          );
        expect(alternates, `${path} hreflang links`).toEqual({
          fr: '',
          nl: '?lang=nl',
          en: '?lang=en',
          ru: '?lang=ru',
          uk: '?lang=ua',
          'x-default': '',
        });
      });
    }
  });

  test('LANG-06 no page shows an untranslated key or a placeholder in any language', async ({ site, page }) => {
    test.slow(); // five pages, each rendered in five languages
    // What a missing translation looks like on this kind of site: the lookup key itself
    // ("home.form_name"), an unfilled variable ("{price}") or a stringified nothing.
    const suspicious = /\b(?:undefined|null|NaN)\b|\[object Object\]|\{\{?\s*\w+\s*\}?\}|\b(?:site|home|carte|account|voucher|blog|prep|reviews|shop|newsletter)\.[a-z0-9_]+\b/g;

    for (const { name, path } of MAIN_PAGES) {
      await site.open(undefined, path);
      for (const lang of LANGS) {
        await test.step(`${name} in ${lang}`, async () => {
          if (lang !== 'fr') await site.switchLanguage(lang);
          const text = clean(await page.locator('body').innerText());
          const found = [...new Set(text.match(suspicious) ?? [])];
          expect(found, `${path} (${lang}) shows raw keys or placeholders`).toEqual([]);
        });
      }
    }
  });
});
