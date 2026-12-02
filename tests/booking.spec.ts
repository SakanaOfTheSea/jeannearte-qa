import { test, expect } from './support/fixtures';
import { euros } from './support/text';

/**
 * The booking flow, up to the last step before sending. No test here clicks "send" on a
 * form that would pass validation, and the write guard would abort the request if one did.
 * The details typed in are obviously fictional and never leave the browser.
 */
const FICTIONAL_VISITOR = {
  name: 'Test Visiteur (QA automatique)',
  email: 'qa-visitor@example.com', // example.com is reserved for documentation: nobody's address
  phone: '+32 000 00 00 00', // not a number anyone can have
  note: 'Test automatique : cette demande ne doit jamais être envoyée.',
};

test.describe('Booking flow (never submitted)', () => {
  test('BOOK-01 the form opens with a treatment chosen and its price on the bill', async ({ booking }) => {
    await booking.open();
    await expect(booking.heading).toHaveText('Réserver un massage');
    await expect(booking.form.locator('legend.step__legend')).toHaveCount(4);

    // Something is preselected, so the bill is never empty.
    const chosen = booking.form.locator('#b-soins input[name="soin"]:checked');
    await expect(chosen).toHaveCount(1);
    await expect(booking.billTreatment).not.toBeEmpty();
    expect(await booking.billTotalEuros()).toBeGreaterThan(0);

    // No account is needed: the contact fields are there for a guest.
    await expect(booking.name).toBeVisible();
    await expect(booking.email).toBeVisible();
  });

  test('BOOK-02 choosing a treatment and a duration updates the bill', async ({ booking }) => {
    await booking.open();

    await booking.treatment('full-body').click();
    await expect(booking.treatmentInput('full-body')).toBeChecked();
    const chips = await booking.durations.allTextContents();
    expect(chips.length, 'full-body has more than one duration').toBeGreaterThan(1);

    for (const chip of chips) {
      const [duration, price] = chip.split('—');
      const min = Number(duration.match(/\d+/)![0]);
      await test.step(`${min} min`, async () => {
        await booking.duration(min).click();
        await expect(booking.billTreatment).toContainText(`${min}`);
        await expect(booking.billPrice).toHaveText(new RegExp(`^${euros(price)}\\s€$`));
        expect(await booking.billTotalEuros()).toBe(euros(price));
      });
    }
  });

  test('BOOK-03 a home visit adds the supplement to the total and asks for an address', async ({ booking }) => {
    await booking.open();
    const base = await booking.billTotalEuros();
    await expect(booking.address).toBeHidden();
    await expect(booking.billSupplement).toBeHidden();

    await booking.place('home').click();
    const supplement = euros(await booking.place('home').textContent());
    await expect(booking.address).toBeVisible();
    await expect(booking.billSupplement).toBeVisible();
    expect(euros(await booking.billSupplement.textContent()), 'supplement line on the bill').toBe(supplement);
    expect(await booking.billTotalEuros(), 'total = treatment + supplement').toBe(base + supplement);

    // Back at the studio the supplement goes away again.
    await booking.place('bungalow').click();
    await expect(booking.billSupplement).toBeHidden();
    expect(await booking.billTotalEuros()).toBe(base);
  });

  test('BOOK-04 the calendar starts on the current week, blocks past days and moves forward', async ({ booking }) => {
    await booking.open();
    await booking.weekLoaded();

    // Days that are over cannot be chosen.
    for (const day of await booking.pastDays.all()) {
      await expect(day.locator('input')).toBeDisabled();
    }

    const firstWeek = await booking.weekLabel.textContent();
    const firstMonday = await booking.days.first().locator('input').inputValue();
    await booking.goToNextWeek();
    const secondMonday = await booking.days.first().locator('input').inputValue();
    const daysApart = (Date.parse(secondMonday) - Date.parse(firstMonday)) / 86_400_000;
    // The form may have skipped ahead to the first week with a free hour, so the first
    // week on screen is not always the calendar week of today; "next" is always +7 days.
    expect(daysApart, '"next week" moves exactly seven days').toBe(7);
    await expect(booking.previousWeek).toBeEnabled();

    await booking.previousWeek.click();
    await expect(booking.weekLabel).toHaveText(firstWeek ?? '');
  });

  test('BOOK-05 a chosen day and hour appear on the bill', async ({ booking }) => {
    await booking.open();
    const date = await booking.pickFirstFreeDay();
    const time = await booking.pickFirstFreeHour();

    const dayOfMonth = String(Number(date.slice(8, 10)));
    await expect(booking.billWhen).toContainText(dayOfMonth);
    await expect(booking.billWhen).toContainText(time);
  });

  test('BOOK-06 a complete request can be prepared, and nothing is sent', async ({ booking, page, blockedWrites }) => {
    const requests: string[] = [];
    page.on('request', (request) => {
      if (request.method() !== 'GET') requests.push(`${request.method()} ${request.url()}`);
    });

    await booking.open(undefined, '/booking?soin=back-massage');
    await expect(booking.treatmentInput('back-massage')).toBeChecked();
    const date = await booking.pickFirstFreeDay();
    const time = await booking.pickFirstFreeHour();

    await booking.name.fill(FICTIONAL_VISITOR.name);
    await booking.email.fill(FICTIONAL_VISITOR.email);
    await booking.phone.fill(FICTIONAL_VISITOR.phone);
    await booking.message.fill(FICTIONAL_VISITOR.note);
    await booking.consent.check();

    // The last state before sending: the bill is complete and the button is ready.
    await expect(booking.billTreatment).toContainText('Massage du dos');
    await expect(booking.billWhen).toContainText(time);
    await expect(booking.billWhen).toContainText(String(Number(date.slice(8, 10))));
    expect(await booking.billTotalEuros()).toBeGreaterThan(0);
    await expect(booking.sendButton).toBeEnabled();
    await expect(booking.sendButton).toHaveText('Envoyer la demande');

    // The test stops here on purpose: "send" is NOT clicked.
    expect(requests, 'no write request was attempted while filling the form').toEqual([]);
    expect(blockedWrites).toEqual([]);
  });
});
