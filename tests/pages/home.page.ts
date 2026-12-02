import type { Locator } from '@playwright/test';
import { SitePage } from './site.page';
import { euros, minutes, type Offer } from '../support/text';

export class HomePage extends SitePage {
  override readonly path = '/';

  // ---------------------------------------------------------------- the short menu card
  get menu(): Locator {
    return this.page.locator('#home-menu');
  }

  menuItemLink(id: string): Locator {
    return this.menu.locator(`a[href="/massage#${id}"]`);
  }

  /** Every treatment and price the home page's card states. */
  async menuOffers(): Promise<Offer[]> {
    const rows = await this.menu.locator('li.home-item:not(.home-item--supp)').evaluateAll((items) =>
      items.flatMap((item) => {
        const id = (item.querySelector('a')?.getAttribute('href') ?? '').split('#')[1] ?? '';
        const variants = [...item.querySelectorAll('.home-item__var')];
        if (variants.length) {
          return variants.map((v) => ({
            id,
            duration: v.querySelector('.line__l')?.textContent ?? '',
            price: v.querySelector('.line__r')?.textContent ?? '',
          }));
        }
        return [
          {
            id,
            duration: item.querySelector('.home-item__meta')?.textContent ?? '',
            price: item.querySelector('.line__r')?.textContent ?? '',
          },
        ];
      }),
    );
    return rows.map((r) => ({ id: r.id, minutes: minutes(r.duration), euros: euros(r.price) }));
  }

  async homeVisitSurcharge(): Promise<number> {
    return euros(await this.menu.locator('li.home-item--supp .line__r').textContent());
  }

  // ---------------------------------------------------------------- contact
  get contactSection(): Locator {
    return this.page.locator('#contact');
  }

  get contactForm(): Locator {
    return this.page.locator('form[data-contact-form]');
  }

  contactField(name: 'name' | 'email' | 'message'): Locator {
    return this.contactForm.locator(`[name="${name}"]`);
  }

  contactError(name: 'name' | 'email' | 'message'): Locator {
    return this.contactForm.locator(`#c-${name}-err`);
  }

  get contactSend(): Locator {
    return this.contactForm.locator('button[type="submit"]');
  }
}
