import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect } from './support/fixtures';
import { MAIN_PAGES } from './pages/site.page';
import { KNOWN_ISSUES } from './support/known-issues';

/**
 * Basic accessibility: what a machine can check (axe-core, WCAG 2.1 A and AA rules) plus
 * a few keyboard checks a machine cannot infer from markup alone.
 *
 * An automated scan finds a minority of real accessibility problems. A green run here
 * means "no known machine-detectable failure", not "accessible": see the manual cases
 * in docs/test-cases.md.
 */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

type Finding = { rule: string; impact: string; help: string; nodes: string[] };

async function scan(page: Page, path: string, theme: 'light' | 'dark'): Promise<Finding[]> {
  const known = KNOWN_ISSUES.filter((k) => k.path === path && (k.theme ?? theme) === theme);
  const results = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .disableRules(known.map((k) => k.rule))
    .analyze();
  for (const issue of known) {
    test.info().annotations.push({ type: 'known issue', description: `${issue.rule} on ${path}: ${issue.report}` });
  }
  return results.violations.map((v) => ({
    rule: v.id,
    impact: v.impact ?? 'unknown',
    help: v.help,
    nodes: v.nodes.map((n) => n.target.join(' ')),
  }));
}

test.describe('Accessibility', () => {
  test.beforeEach(async ({ page }) => {
    // The site fades sections in as they scroll into view. With reduced motion it shows
    // them at once, so the scan reads the finished page instead of a half-faded one.
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  for (const { name, path } of MAIN_PAGES) {
    test(`A11Y-01 ${name}: no WCAG A/AA violations found by axe`, async ({ site, page }) => {
      await site.open(undefined, path);
      await site.settled();
      expect(await scan(page, path, 'light')).toEqual([]);
    });
  }

  for (const { name, path } of MAIN_PAGES.filter((p) => ['/', '/booking'].includes(p.path))) {
    test(`A11Y-02 ${name}, dark theme: no WCAG A/AA violations found by axe`, async ({ site, page }) => {
      // The site follows the system theme; a dark theme is a second set of colours to get contrast wrong in.
      await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
      await site.open(undefined, path);
      await expect(site.html).toHaveClass(/\bdark\b/);
      await site.settled();
      expect(await scan(page, path, 'dark')).toEqual([]);
    });
  }

  test('A11Y-03 the first Tab stop is a "skip to content" link that works', async ({ home, page }) => {
    await home.open();
    await page.keyboard.press('Tab');
    const skip = page.locator('a.skip');
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport(); // hidden until focused, visible once it is
    await expect(skip).toHaveText('Aller au contenu');

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
    // The next Tab continues inside the main content, not back in the header.
    await page.keyboard.press('Tab');
    const insideMain = await page.evaluate(() => !!document.activeElement?.closest('main'));
    expect(insideMain, 'focus continues inside <main>').toBe(true);
  });

  test('A11Y-04 the booking form can be filled with the keyboard alone', async ({ booking, page }) => {
    await booking.open();
    await booking.weekLoaded();

    // Treatments are a radio group: arrow keys move the choice, and the bill follows.
    const ids = await booking.treatmentInputs.evaluateAll((inputs) => inputs.map((i) => (i as HTMLInputElement).value));
    await booking.treatmentInput(ids[0]).focus();
    await page.keyboard.press('ArrowDown');
    await expect(booking.treatmentInput(ids[1])).toBeChecked();
    await expect(booking.treatmentInput(ids[1])).toBeFocused();

    // The consent box toggles with Space.
    await booking.consent.focus();
    await page.keyboard.press('Space');
    await expect(booking.consent).toBeChecked();

    // A focused control shows a visible focus ring (WCAG 2.4.7).
    await booking.name.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    const ring = await booking.name.evaluate((el) => {
      const style = getComputedStyle(el);
      return { outline: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0, shadow: style.boxShadow !== 'none' };
    });
    expect(ring.outline || ring.shadow, 'focused field has an outline or a focus shadow').toBe(true);
  });

  test('A11Y-05 the language menu opens with the keyboard and names the language of each option', async ({ home, page }) => {
    await home.open();
    const summary = home.languagePicker.locator('summary');
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(home.languagePicker).toHaveAttribute('open', '');

    // Each option is written in its own language and says so, so a screen reader
    // pronounces "Nederlands" as Dutch and "Українська" as Ukrainian (WCAG 3.1.2).
    const options = await home.languagePicker
      .locator('a[data-lang]')
      .evaluateAll((links) => links.map((a) => ({ code: a.getAttribute('data-lang'), lang: a.getAttribute('lang') })));
    expect(options).toEqual([
      { code: 'fr', lang: 'fr' },
      { code: 'nl', lang: 'nl' },
      { code: 'en', lang: 'en' },
      { code: 'ru', lang: 'ru' },
      { code: 'ua', lang: 'uk' },
    ]);

    await page.keyboard.press('Escape');
    await expect(home.languagePicker).not.toHaveAttribute('open', '');
  });
});
