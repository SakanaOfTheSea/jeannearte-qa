import { test, expect } from './support/fixtures';

/**
 * Validation messages. Each test presses "send" on a form that is incomplete or wrong
 * on purpose, and checks three things: the visitor is told what to fix, the field is
 * marked for assistive technology, and NOTHING is sent. The last point is what makes
 * these tests safe on production: the site validates in the browser before any request,
 * and the write guard (support/fixtures.ts) fails the test if a request is attempted.
 *
 * Not covered here, on purpose: a valid submission of any form, and the sign-in form.
 */
test.describe('Form validation (nothing is ever sent)', () => {
  test.describe('booking form', () => {
    test('FORM-01 sending an empty form names every missing detail and sends nothing', async ({ booking, page }) => {
      await booking.open();
      await booking.weekLoaded();
      await booking.sendButton.click();

      await expect(booking.error('nom')).toBeVisible();
      await expect(booking.error('nom')).not.toBeEmpty();
      await expect(booking.error('email')).toBeVisible();
      await expect(booking.error('consent')).toBeVisible();
      await expect(booking.error('when'), 'no hour was chosen').toBeVisible();
      await expect(booking.status, 'a summary line near the button').not.toBeEmpty();

      // The fields are flagged for screen readers and tied to their message.
      await expect(booking.name).toHaveAttribute('aria-invalid', 'true');
      await expect(booking.email).toHaveAttribute('aria-invalid', 'true');
      await expect(booking.name).toHaveAttribute('aria-describedby', /b-nom-err/);

      // Focus goes to the first thing to fix, so a keyboard user is not left at the button.
      const focused = await page.evaluate(() => document.activeElement?.getAttribute('name') ?? document.activeElement?.id ?? '');
      expect(['jour', 'heure', 'b-week-label'], `focus is on the day/hour step, got "${focused}"`).toContain(focused);

      // Still on the form: no receipt, the button is usable again.
      await expect(booking.form).toBeVisible();
      await expect(booking.sendButton).toBeEnabled();
    });

    test('FORM-02 a malformed e-mail address gets its own message', async ({ booking }) => {
      await booking.open();
      await booking.weekLoaded();
      await booking.name.fill('Test Visiteur (QA automatique)');
      await booking.email.fill('pas-une-adresse');
      await booking.sendButton.click();

      await expect(booking.error('email')).toBeVisible();
      const malformed = await booking.error('email').textContent();
      await expect(booking.error('nom'), 'the name is fine').toBeHidden();

      // "Missing" and "malformed" are different problems and say so differently.
      await booking.email.fill('');
      await booking.sendButton.click();
      await expect(booking.error('email')).toBeVisible();
      await expect(booking.error('email')).not.toHaveText(malformed ?? '');
    });

    test('FORM-03 a home visit cannot be requested without an address', async ({ booking }) => {
      await booking.open();
      await booking.weekLoaded();
      await booking.place('home').click();
      await booking.sendButton.click();

      await expect(booking.error('adresse')).toBeVisible();
      await expect(booking.address).toHaveAttribute('aria-invalid', 'true');

      // At the studio no address is asked for.
      await booking.place('bungalow').click();
      await booking.sendButton.click();
      await expect(booking.error('adresse')).toBeHidden();
    });
  });

  test.describe('contact form (home page)', () => {
    test('FORM-04 sending an empty form marks all three fields and sends nothing', async ({ home }) => {
      await home.open();
      await home.contactSend.scrollIntoViewIfNeeded();
      await home.contactSend.click();

      for (const field of ['name', 'email', 'message'] as const) {
        await expect(home.contactError(field), `${field} message`).toBeVisible();
        await expect(home.contactError(field)).not.toBeEmpty();
        await expect(home.contactField(field)).toHaveAttribute('aria-invalid', 'true');
      }
      await expect(home.contactField('name'), 'focus moves to the first field to fix').toBeFocused();
      await expect(home.contactSend).toBeEnabled();
    });

    test('FORM-05 only the e-mail is flagged when only the e-mail is wrong', async ({ home }) => {
      await home.open();
      await home.contactField('name').fill('Test Visiteur (QA automatique)');
      await home.contactField('email').fill('visiteur@sans-domaine');
      await home.contactField('message').fill('Test automatique : ce message ne doit jamais être envoyé.');
      await home.contactSend.click();

      await expect(home.contactError('email')).toBeVisible();
      await expect(home.contactError('name')).toBeHidden();
      await expect(home.contactError('message')).toBeHidden();
      await expect(home.contactField('email')).toBeFocused();
    });

    test('FORM-06 a message disappears as soon as its field is corrected', async ({ home }) => {
      await home.open();
      await home.contactSend.click();
      await expect(home.contactError('name')).toBeVisible();

      await home.contactField('name').pressSequentially('T');
      await expect(home.contactError('name')).toBeHidden();
      await expect(home.contactField('name')).not.toHaveAttribute('aria-invalid', 'true');
      // The other fields are still wrong and still say so.
      await expect(home.contactError('message')).toBeVisible();
    });
  });

  test.describe('gift voucher form', () => {
    test('FORM-07 sending an empty form asks for the choice, the giver and the e-mail', async ({ voucher }) => {
      await voucher.open();
      await voucher.formIsScripted();
      await voucher.sendButton.click();

      for (const field of ['soin', 'from', 'email'] as const) {
        await expect(voucher.error(field), `${field} message`).toBeVisible();
        await expect(voucher.error(field)).not.toBeEmpty();
      }
      await expect(voucher.choice).toHaveAttribute('aria-invalid', 'true');
      await expect(voucher.choice).toBeFocused();
      // Optional fields are not complained about.
      await expect(voucher.field('to')).not.toHaveAttribute('aria-invalid', 'true');
      await expect(voucher.field('phone')).not.toHaveAttribute('aria-invalid', 'true');
    });
  });

  test('FORM-08 validation messages follow the language of the page', async ({ home }) => {
    await home.open();
    await home.contactSend.click();
    await expect(home.contactError('name')).toBeVisible();
    const french = await home.contactError('name').textContent();

    // Switching language with the messages on screen translates them in place.
    await home.switchLanguage('en');
    await expect(home.contactError('name')).toBeVisible();
    await expect(home.contactError('name')).not.toHaveText(french ?? '');
    await expect(home.contactError('name')).toHaveText(/name/i);
  });
});
