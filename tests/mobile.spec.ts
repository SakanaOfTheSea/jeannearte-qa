import { test, expect } from './support/fixtures';
import { MAIN_PAGES } from './pages/site.page';

/**
 * Phone layout. Runs in the "mobile" project only (Pixel 7 emulation: 412 px wide, touch,
 * a phone user agent). Most visitors of a local massage practice arrive on a phone, from
 * a map or a messenger link, so the phone layout is the main layout.
 */
test.describe('Phone layout', () => {
  for (const { name, path } of MAIN_PAGES) {
    test(`MOB-01 ${name}: the page fits the screen, with no sideways scrolling`, async ({ site }) => {
      await site.open(undefined, path);
      const { overflows, pageWidth, windowWidth } = await site.overflowsSideways();
      expect(overflows, `page is ${pageWidth}px wide in a ${windowWidth}px window`).toBe(false);
    });
  }

  test('MOB-02 the menu button replaces the navigation bar and opens the menu', async ({ home, page }) => {
    await home.open();
    await expect(home.mainNav).toBeHidden();
    await expect(home.menuButton).toBeVisible();
    await expect(home.menuPanel).toBeHidden();

    await home.menuButton.click();
    await expect(home.menuPanel).toBeVisible();
    for (const target of ['carte', 'voucher', 'blog'] as const) {
      await expect(home.menuPanel.locator(`a[data-nav="${target}"]`)).toBeVisible();
    }
    await expect(home.menuPanel.locator('a[data-lang]')).toHaveCount(5);
    // The phone number is one tap away for someone who would rather call.
    await expect(home.menuPanel.locator('a[href^="tel:"]')).toBeVisible();

    await home.menuPanel.locator('a[data-nav="carte"]').click();
    await expect(page).toHaveURL(/\/massage$/);
    await home.ready();
    await expect(home.heading).toHaveText('Carte des massages');
    await expect(home.menuPanel, 'the menu is closed on the new page').toBeHidden();
  });

  test('MOB-03 "Réserver" stays in the header, without opening the menu', async ({ carte, page }) => {
    await carte.open();
    await expect(carte.bookButton).toBeVisible();
    await expect(carte.bookButton).toBeInViewport();
    await carte.bookButton.click();
    await expect(page).toHaveURL(/\/booking$/);
  });

  test('MOB-04 the language can be changed from the phone menu', async ({ home }) => {
    await home.open();
    await home.menuButton.click();
    await home.menuPanel.locator('a[data-lang="en"]').click();
    await expect(home.html).toHaveAttribute('lang', 'en');
    await expect(home.bookButton).toHaveText('Book');
  });

  test('MOB-05 the booking form works by touch: targets are large enough and the bill follows', async ({ booking }) => {
    await booking.open();
    await booking.treatment('full-body').tap();
    await expect(booking.treatmentInput('full-body')).toBeChecked();
    await booking.pickFirstFreeDay();
    const time = await booking.pickFirstFreeHour();
    await expect(booking.billWhen).toContainText(time);

    // WCAG 2.5.8 (AA) asks for targets of at least 24 × 24 CSS pixels. The choices in
    // this form sit close together, which is where a too-small target hurts.
    const groups = {
      treatment: booking.form.locator('#b-soins label.opt'),
      duration: booking.durations,
      day: booking.days,
      hour: booking.form.locator('#b-slots label.slot'),
    };
    for (const [what, group] of Object.entries(groups)) {
      for (const box of await group.evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => ({ w: r.width, h: r.height })))) {
        expect(Math.min(box.w, box.h), `${what} target is ${Math.round(box.w)}×${Math.round(box.h)}px`).toBeGreaterThanOrEqual(24);
      }
    }
    const send = await booking.sendButton.boundingBox();
    expect(send!.height, 'the send button is a comfortable 44px or more').toBeGreaterThanOrEqual(44);
  });

  test('MOB-06 form fields use text of 16px or more, so a phone does not zoom in on focus', async ({ booking, home, voucher, page }) => {
    // iOS Safari zooms the page when a focused field has text smaller than 16px, and
    // does not zoom back: the visitor is left with a page that scrolls sideways.
    const small: string[] = [];
    const check = async (where: string) => {
      const found = await page
        .locator('main input:not([type=radio]):not([type=checkbox]):not([type=hidden]), main select, main textarea, footer input, footer textarea')
        .evaluateAll((fields) =>
          fields
            .filter((f) => (f as HTMLElement).offsetParent !== null && !f.closest('[aria-hidden="true"]'))
            .map((f) => ({ id: f.id || f.getAttribute('name') || f.tagName, size: parseFloat(getComputedStyle(f).fontSize) }))
            .filter((f) => f.size < 16),
        );
      small.push(...found.map((f) => `${where}: ${f.id} is ${f.size}px`));
    };

    await booking.open();
    await check('/booking');
    await home.open();
    await check('/');
    await voucher.open();
    await check('/bon-cadeau');
    expect(small, 'fields with text under 16px').toEqual([]);
  });

  test('MOB-07 every main page still fits a 320px-wide screen', async ({ site, page }) => {
    // WCAG 1.4.10 "Reflow": content must work at 320 CSS pixels without scrolling in two
    // directions. It is also the width of a small phone, or of a normal one zoomed in.
    await page.setViewportSize({ width: 320, height: 640 });
    for (const { name, path } of MAIN_PAGES) {
      await test.step(name, async () => {
        await site.open(undefined, path);
        const { overflows, pageWidth } = await site.overflowsSideways();
        expect(overflows, `${path} is ${pageWidth}px wide at 320px`).toBe(false);
      });
    }
  });
});
