import { expect, type Locator, type Page, type Response } from '@playwright/test';
import { backOff, canRetry, politePause } from '../support/pace';

export const LANGS = ['fr', 'nl', 'en', 'ru', 'ua'] as const;
export type Lang = (typeof LANGS)[number];

/** The site calls Ukrainian "ua" in its URLs; the HTML lang attribute must be the ISO code "uk". */
export const htmlLang = (lang: Lang): string => (lang === 'ua' ? 'uk' : lang);

/** The pages a visitor reaches from the navigation: the scope of the cross-page checks. */
export const MAIN_PAGES = [
  { name: 'home', path: '/' },
  { name: 'massage menu', path: '/massage' },
  { name: 'booking', path: '/booking' },
  { name: 'gift voucher', path: '/bon-cadeau' },
  { name: 'blog', path: '/blog' },
] as const;

/**
 * What every page of the site shares: header, footer, language and the "ready" moment.
 *
 * Locators use the site's own data-* hooks (data-nav, data-lang) rather than visible text,
 * because every label exists in five languages. Tests that are about the wording itself
 * assert on text and roles.
 */
export class SitePage {
  readonly path: string = '/';

  constructor(readonly page: Page) {}

  /** Opens the page (in `lang` when given) and waits until the site has rendered its data. */
  async open(lang?: Lang, path: string = this.path): Promise<Response | null> {
    const url = lang ? `${path}${path.includes('?') ? '&' : '?'}lang=${lang}` : path;
    for (let attempt = 0; ; attempt++) {
      await politePause();
      const response = await this.page.goto(url);
      if (response?.status() === 429 && canRetry(attempt)) {
        await backOff(attempt, response.headers()['retry-after']);
        continue;
      }
      await this.ready();
      return response;
    }
  }

  /**
   * The static HTML is a complete French page; scripts then fill the data-driven regions
   * (prices, calendar, reviews) and translate. Until that is done the site keeps those
   * regions, or the whole body for a translated page, invisible. "Ready" is the moment
   * everything is shown: nothing waits for data, nothing is still hidden.
   *
   * The last condition matters for the accessibility scan: axe skips what is hidden, so a
   * scan that starts too early reports a clean page it has not looked at.
   */
  async ready(): Promise<void> {
    await this.page.waitForFunction(() => {
      const root = document.documentElement;
      if (!root.classList.contains('js') || root.classList.contains('i18n-wait')) return false;
      if (document.querySelector('[data-live]:not(.is-live)')) return false;
      if (getComputedStyle(document.body).opacity !== '1') return false;
      return [...document.querySelectorAll('[data-live]')].every((region) => getComputedStyle(region).visibility === 'visible');
    });
  }

  /** Ready, and no entrance animation still running. Use with reduced motion emulated, where nothing loops. */
  async settled(): Promise<void> {
    await this.ready();
    await this.page.waitForFunction(() => document.getAnimations().every((animation) => animation.playState !== 'running'));
  }

  get html(): Locator {
    return this.page.locator('html');
  }

  get heading(): Locator {
    return this.page.locator('main h1');
  }

  // ---------------------------------------------------------------- header
  get header(): Locator {
    return this.page.locator('header.mast');
  }

  /** The desktop navigation bar (hidden on a phone, where the menu button replaces it). */
  get mainNav(): Locator {
    return this.header.locator('nav.mast__nav');
  }

  navLink(target: 'carte' | 'blog'): Locator {
    return this.mainNav.locator(`a[data-nav="${target}"]`);
  }

  get brandLink(): Locator {
    return this.header.locator('a.brand');
  }

  get bookButton(): Locator {
    return this.header.locator('a[data-nav="book"]');
  }

  get languagePicker(): Locator {
    return this.header.locator('details.lang');
  }

  /** Picks a language in the header, as a visitor on a computer does: the page changes in place. */
  async switchLanguage(lang: Lang): Promise<void> {
    await this.languagePicker.locator('summary').click();
    await this.languagePicker.locator(`a[data-lang="${lang}"]`).click();
    await expect(this.html).toHaveAttribute('lang', htmlLang(lang));
  }

  // ---------------------------------------------------------------- phone menu
  get menuButton(): Locator {
    return this.header.locator('details.mast__menu > summary');
  }

  get menuPanel(): Locator {
    return this.header.locator('details.mast__menu .panel');
  }

  // ---------------------------------------------------------------- footer
  get footer(): Locator {
    return this.page.locator('footer.foot');
  }

  footerLink(target: 'carte' | 'book' | 'voucher' | 'blog' | 'account'): Locator {
    return this.footer.locator(`a[data-nav="${target}"]`);
  }

  /** The business details printed at the bottom of every page. */
  get footerPhone(): Locator {
    return this.footer.locator('address a[href^="tel:"]');
  }

  get footerMail(): Locator {
    return this.footer.locator('address a[href^="mailto:"]');
  }

  get footerWhatsApp(): Locator {
    return this.footer.locator('address a[href*="wa.me"]');
  }

  get footerAddress(): Locator {
    return this.footer.locator('address p').first();
  }

  get footerCompanyNumber(): Locator {
    return this.footer.locator('.foot__legal');
  }

  /** True when the page is wider than the window, i.e. it scrolls sideways. */
  async overflowsSideways(): Promise<{ overflows: boolean; pageWidth: number; windowWidth: number }> {
    return this.page.evaluate(() => {
      const root = document.documentElement;
      return {
        overflows: root.scrollWidth > root.clientWidth,
        pageWidth: root.scrollWidth,
        windowWidth: root.clientWidth,
      };
    });
  }
}
