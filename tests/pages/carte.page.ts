import type { Locator } from '@playwright/test';
import { SitePage } from './site.page';
import { euros, minutes, type Offer } from '../support/text';

/** /massage: the full menu ("Carte des massages"). The reference for every price on the site. */
export class CartePage extends SitePage {
  override readonly path = '/massage';

  dish(id: string): Locator {
    return this.page.locator(`article.dish#${id}`);
  }

  /** The treatments a visitor can book: every dish with a "Réserver" link. */
  get bookableDishes(): Locator {
    return this.page.locator('article.dish:has(a.dish__book)');
  }

  bookLink(id: string): Locator {
    return this.dish(id).locator('a.dish__book');
  }

  details(id: string): Locator {
    return this.dish(id).locator('details.more');
  }

  /** Every treatment, duration and price as the menu prints them. */
  async offers(): Promise<Offer[]> {
    const rows = await this.bookableDishes.evaluateAll((dishes) =>
      dishes.flatMap((dish) => {
        // Two layouts: a treatment with several durations lists one line per duration;
        // one with a single duration carries its price in the heading.
        const lines = [...dish.querySelectorAll('p.line')];
        if (lines.length) {
          return lines.map((line) => ({
            id: dish.id,
            duration: line.querySelector('.line__l')?.textContent ?? '',
            price: line.querySelector('.line__r')?.textContent ?? '',
          }));
        }
        return [
          {
            id: dish.id,
            duration: dish.querySelector('.dish__dur')?.textContent ?? '',
            price: dish.querySelector('.dish__name .line__r')?.textContent ?? '',
          },
        ];
      }),
    );
    return rows.map((r) => ({ id: r.id, minutes: minutes(r.duration), euros: euros(r.price) }));
  }

  async homeVisitSurcharge(): Promise<number> {
    return euros(await this.page.locator('article.dish--supp .dish__name .line__r').textContent());
  }

  /** The same offers as search engines read them, from the page's schema.org data. */
  async structuredOffers(): Promise<Offer[]> {
    const blocks = await this.page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((scripts) => scripts.map((s) => JSON.parse(s.textContent ?? 'null')));
    const catalog = blocks.find((b) => b && b['@type'] === 'OfferCatalog');
    if (!catalog) throw new Error('No OfferCatalog structured data on /massage');
    const offers: Offer[] = [];
    for (const entry of catalog.itemListElement ?? []) {
      const service = entry.item;
      const id = String(service['@id'] ?? '').split('#')[1] ?? '';
      const list = Array.isArray(service.offers) ? service.offers : [service.offers];
      for (const offer of list) {
        // The duration is only in the offer's name ("Massage du dos — 30 min"): read the number after the dash.
        const duration = String(offer.name ?? '').split('—').pop();
        offers.push({ id, minutes: minutes(duration), euros: Number(offer.price) });
      }
    }
    return offers;
  }
}
