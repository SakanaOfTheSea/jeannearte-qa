import { expect, type Locator } from '@playwright/test';
import { SitePage } from './site.page';
import { clean } from '../support/text';

/** /bon-cadeau: the gift voucher request form. Never sent by this suite. */
export class VoucherPage extends SitePage {
  override readonly path = '/bon-cadeau';

  get form(): Locator {
    return this.page.locator('form[data-gift-form]');
  }

  get choice(): Locator {
    return this.form.locator('#g-soin');
  }

  field(name: 'to' | 'from' | 'email' | 'phone' | 'message'): Locator {
    return this.form.locator(`[name="${name}"]`);
  }

  error(name: 'soin' | 'from' | 'email'): Locator {
    return this.form.locator(`#g-${name}-err`);
  }

  get price(): Locator {
    return this.form.locator('#g-price');
  }

  get sendButton(): Locator {
    return this.form.locator('button[type="submit"]');
  }

  /**
   * The static page lists the treatments without prices; the script adds them. Waiting
   * for a price in the list is how a test knows the form is the scripted one, whose
   * validation runs in the browser. (Without the script the form would post natively.)
   */
  async formIsScripted(): Promise<void> {
    await expect(this.choice.locator('option', { hasText: '€' }).first()).toBeAttached();
  }

  /** The treatments on offer: value "<id>:<minutes>" and the visible text with its price. */
  async options(): Promise<{ id: string; minutes: number; text: string }[]> {
    const raw = await this.choice.locator('option').evaluateAll((opts) =>
      opts.map((o) => ({ value: (o as HTMLOptionElement).value, text: o.textContent ?? '' })),
    );
    return raw
      .filter((o) => /^[a-z0-9-]+:\d+$/.test(o.value))
      .map((o) => {
        const [id, min] = o.value.split(':');
        return { id, minutes: Number(min), text: clean(o.text) };
      });
  }
}
