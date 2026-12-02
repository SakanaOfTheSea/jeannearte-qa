import { test, expect } from './support/fixtures';
import { LANGS, MAIN_PAGES } from './pages/site.page';
import { clean, digits, euros, sortOffers } from './support/text';

/**
 * A price on this site is printed in several places: the full menu, the short card on the
 * home page, the booking form, the gift voucher list and the data search engines read.
 * The menu (/massage) is taken as the reference; every other place must agree with it.
 * The tests compare the places with each other, never with numbers written in the test,
 * so a deliberate price change does not break them, and a half-finished one does.
 */
test.describe('Prices and business details', () => {
  test('CONT-01 the menu gives every bookable treatment a name, a duration and a price', async ({ carte }) => {
    await carte.open();
    const dishes = carte.bookableDishes;
    expect(await dishes.count(), 'bookable treatments on the menu').toBeGreaterThan(0);

    for (const dish of await dishes.all()) {
      await expect(dish.locator('.dish__name')).not.toBeEmpty();
    }
    const offers = await carte.offers();
    for (const offer of offers) {
      expect(offer.minutes, `${offer.id} duration`).toBeGreaterThan(0);
      expect(offer.euros, `${offer.id} price`).toBeGreaterThan(0);
    }
    // One line per treatment and duration: no duplicates.
    expect(new Set(offers.map((o) => `${o.id}:${o.minutes}`)).size).toBe(offers.length);
  });

  test('CONT-02 the home page card shows the same prices as the menu', async ({ carte, home }) => {
    await carte.open();
    const reference = sortOffers(await carte.offers());
    await home.open();
    expect(sortOffers(await home.menuOffers())).toEqual(reference);
  });

  test('CONT-03 the booking form offers the same treatments at the same prices as the menu', async ({ carte, booking }) => {
    await carte.open();
    const reference = sortOffers(await carte.offers());
    await booking.open();
    expect(sortOffers(await booking.offers())).toEqual(reference);
  });

  test('CONT-04 the gift voucher list matches the menu', async ({ carte, voucher }) => {
    await carte.open();
    const reference = sortOffers(await carte.offers());
    await voucher.open();
    await voucher.formIsScripted();
    const options = await voucher.options();

    expect(options.map((o) => `${o.id}:${o.minutes}`).sort(), 'treatments and durations on offer').toEqual(
      reference.map((o) => `${o.id}:${o.minutes}`).sort(),
    );
    for (const option of options) {
      const menuPrice = reference.find((o) => o.id === option.id && o.minutes === option.minutes)!.euros;
      // During a promotion an option reads "50 € au lieu de 100 €": the menu price must
      // still be there as the full price. Outside one, it is the only amount.
      const amounts = [...option.text.matchAll(/(\d+(?:[.,]\d+)?)\s*€/g)].map((m) => Number(m[1].replace(',', '.')));
      expect(amounts, `"${option.text}" states the menu price of ${menuPrice} €`).toContain(menuPrice);
    }
  });

  test('CONT-05 the prices given to search engines match the prices on the page', async ({ carte }) => {
    await carte.open();
    expect(sortOffers(await carte.structuredOffers())).toEqual(sortOffers(await carte.offers()));
  });

  test('CONT-06 the home-visit supplement is the same on the home page, the menu and the booking form', async ({ carte, home, booking }) => {
    await carte.open();
    const reference = await carte.homeVisitSurcharge();
    expect(reference).toBeGreaterThan(0);

    await home.open();
    expect(await home.homeVisitSurcharge(), 'home page card').toBe(reference);

    await booking.open();
    expect(euros(await booking.place('home').textContent()), 'booking form, place option').toBe(reference);
  });

  test('CONT-07 prices and durations do not change with the language', async ({ carte }) => {
    await carte.open();
    const french = sortOffers(await carte.offers());
    for (const lang of LANGS.filter((l) => l !== 'fr')) {
      await test.step(lang, async () => {
        await carte.switchLanguage(lang);
        expect(sortOffers(await carte.offers()), `menu in ${lang}`).toEqual(french);
      });
    }
  });

  test('CONT-08 phone, e-mail and address are the same on every page, and their links match what is shown', async ({ site, page }) => {
    const seen: Record<string, { phone: string; mail: string; address: string; company: string }> = {};

    for (const { name, path } of MAIN_PAGES) {
      await test.step(name, async () => {
        await site.open(undefined, path);
        const phone = clean(await site.footerPhone.textContent());
        const mail = clean(await site.footerMail.textContent());

        // A link must dial, write to and open the number and address a visitor reads.
        expect(digits(await site.footerPhone.getAttribute('href')), 'tel: link').toBe(digits(phone));
        expect(await site.footerMail.getAttribute('href'), 'mailto: link').toBe(`mailto:${mail}`);
        expect(digits(await site.footerWhatsApp.getAttribute('href')), 'WhatsApp link').toBe(digits(phone));

        // The contact block ("Contactez Jeanne") repeats the number in large type.
        expect(digits(await page.locator('.contact__tel').textContent()), 'contact block phone').toBe(digits(phone));

        seen[path] = {
          phone,
          mail,
          address: clean(await site.footerAddress.textContent()),
          company: clean(await site.footerCompanyNumber.textContent()),
        };
      });
    }

    const reference = seen['/'];
    expect(reference.phone).toMatch(/^\+32/);
    expect(reference.address).toContain('Walhain');
    expect(reference.company, 'Belgian company number').toMatch(/\d{4}\.\d{3}\.\d{3}/);
    for (const [path, details] of Object.entries(seen)) {
      expect(details, `footer details on ${path}`).toEqual(reference);
    }
  });

  test('CONT-09 the "directions" link points at the address given to search engines', async ({ home, page }) => {
    await home.open();
    const business = await page
      .locator('script[type="application/ld+json"]')
      .evaluateAll((scripts) =>
        scripts.map((s) => JSON.parse(s.textContent ?? 'null')).find((b) => b && b['@type'] === 'HealthAndBeautyBusiness'),
      );
    expect(business, 'business structured data on the home page').toBeTruthy();

    const href = await page.locator('a[data-home-map]').getAttribute('href');
    const destination = new URL(href!).searchParams.get('destination');
    expect(destination).toBe(`${business.geo.latitude},${business.geo.longitude}`);

    // The street address in that data is the one printed in the footer.
    const footer = clean(await home.footerAddress.textContent());
    expect(footer).toContain(business.address.streetAddress);
    expect(footer).toContain(business.address.postalCode);
    expect(digits(business.telephone)).toBe(digits(await home.footerPhone.textContent()));
  });
});
