import { expect, type Locator } from '@playwright/test';
import { SitePage } from './site.page';
import { euros, minutes, type Offer } from '../support/text';

/**
 * /booking: the request form. Four steps on one page (treatment and duration, place,
 * day and preferred hour, contact details), a running bill, a consent box and "send".
 *
 * This page object deliberately has NO method that clicks "send" with a valid form.
 * `sendButton` is exposed so tests can assert on it and trigger validation on an
 * incomplete form; the write guard in fixtures.ts is the second line of defence.
 */
export class BookingPage extends SitePage {
  override readonly path = '/booking';

  get form(): Locator {
    return this.page.locator('form#booking');
  }

  // ---------------------------------------------------------------- step 1: treatment + duration
  /** The radios are visually hidden behind their labels, so tests click the label, as a visitor does. */
  treatment(id: string): Locator {
    return this.form.locator(`#b-soins label.opt:has(input[value="${id}"])`);
  }

  treatmentInput(id: string): Locator {
    return this.form.locator(`#b-soins input[name="soin"][value="${id}"]`);
  }

  get treatmentInputs(): Locator {
    return this.form.locator('#b-soins input[name="soin"]');
  }

  get durations(): Locator {
    return this.form.locator('#b-durees label.chip');
  }

  duration(min: number): Locator {
    return this.form.locator(`#b-durees label.chip:has(input[value="${min}"])`);
  }

  // ---------------------------------------------------------------- step 2: place
  place(kind: 'bungalow' | 'home'): Locator {
    return this.form.locator(`#st-lieu label.opt:has(input[value="${kind}"])`);
  }

  get address(): Locator {
    return this.form.locator('#b-adresse');
  }

  // ---------------------------------------------------------------- step 3: day + hour
  get week(): Locator {
    return this.form.locator('#b-days');
  }

  get weekLabel(): Locator {
    return this.form.locator('#b-week-label');
  }

  get previousWeek(): Locator {
    return this.form.locator('button[data-week="-1"]');
  }

  get nextWeek(): Locator {
    return this.form.locator('button[data-week="1"]');
  }

  get days(): Locator {
    return this.week.locator('label.day');
  }

  get freeDays(): Locator {
    return this.week.locator('label.day:has(input:not(:disabled))');
  }

  get pastDays(): Locator {
    return this.week.locator('label.day.is-past');
  }

  get freeHours(): Locator {
    return this.form.locator('#b-slots label.slot:has(input:not(:disabled))');
  }

  get chosenDay(): Locator {
    return this.week.locator('input[name="jour"]:checked');
  }

  get chosenHour(): Locator {
    return this.form.locator('#b-slots input[name="heure"]:checked');
  }

  /** The calendar asks the server which hours are free; it marks itself busy while it waits. */
  async weekLoaded(): Promise<void> {
    await expect(this.week).not.toHaveAttribute('aria-busy', 'true');
    await expect(this.days).toHaveCount(7);
  }

  async goToNextWeek(): Promise<void> {
    const before = await this.weekLabel.textContent();
    await this.nextWeek.click();
    await expect(this.weekLabel).not.toHaveText(before ?? '');
    await this.weekLoaded();
  }

  /**
   * Picks the first day that still has free hours, looking up to `maxWeeks` ahead.
   * Availability is live data the test does not control, so it searches instead of
   * assuming a date. Returns the chosen ISO date.
   */
  async pickFirstFreeDay(maxWeeks = 6): Promise<string> {
    await this.weekLoaded();
    for (let i = 0; i < maxWeeks; i++) {
      if ((await this.freeDays.count()) > 0) {
        const day = this.freeDays.first();
        await day.click();
        const date = await day.locator('input').inputValue();
        await expect(this.chosenDay).toHaveValue(date);
        return date;
      }
      await this.goToNextWeek();
    }
    throw new Error(`No free day in the next ${maxWeeks} weeks: the calendar is fully booked or closed`);
  }

  async pickFirstFreeHour(): Promise<string> {
    const hour = this.freeHours.first();
    await hour.click();
    const time = await hour.locator('input').inputValue();
    await expect(this.chosenHour).toHaveValue(time);
    return time;
  }

  // ---------------------------------------------------------------- step 4: contact details
  get name(): Locator {
    return this.form.locator('#b-nom');
  }

  get email(): Locator {
    return this.form.locator('#b-email');
  }

  get phone(): Locator {
    return this.form.locator('#b-tel');
  }

  get message(): Locator {
    return this.form.locator('#b-msg');
  }

  get consent(): Locator {
    return this.form.locator('#b-consent');
  }

  error(field: 'nom' | 'email' | 'consent' | 'when' | 'adresse'): Locator {
    return this.form.locator(`#b-${field}-err`);
  }

  get sendButton(): Locator {
    return this.form.locator('#b-send');
  }

  get status(): Locator {
    return this.form.locator('#b-status');
  }

  // ---------------------------------------------------------------- the bill
  get bill(): Locator {
    return this.form.locator('#b-bill');
  }

  get billTreatment(): Locator {
    return this.bill.locator('#r-soin');
  }

  get billPrice(): Locator {
    return this.bill.locator('#r-price');
  }

  get billSupplement(): Locator {
    return this.bill.locator('#r-supp');
  }

  get billWhen(): Locator {
    return this.bill.locator('#r-when');
  }

  get billTotal(): Locator {
    return this.bill.locator('#r-total');
  }

  async billTotalEuros(): Promise<number> {
    return euros(await this.billTotal.textContent());
  }

  /** Every treatment and duration the form offers, with the price printed on its chip. */
  async offers(): Promise<Offer[]> {
    const ids = await this.treatmentInputs.evaluateAll((inputs) => inputs.map((i) => (i as HTMLInputElement).value));
    const offers: Offer[] = [];
    for (const id of ids) {
      await this.treatment(id).click();
      await expect(this.treatmentInput(id)).toBeChecked();
      for (const text of await this.durations.allTextContents()) {
        const [duration, price] = text.split('—');
        offers.push({ id, minutes: minutes(duration), euros: euros(price) });
      }
    }
    return offers;
  }
}
