# jeannearte-qa

QA for **[jeannearte.be](https://jeannearte.be)**, a live business website: a test plan,
30 manual test cases, three bug reports, and 80 automated Playwright tests that run
against the live site every night.

[![tests](https://github.com/SakanaOfTheSea/jeannearte-qa/actions/workflows/tests.yml/badge.svg)](https://github.com/SakanaOfTheSea/jeannearte-qa/actions/workflows/tests.yml)

**Latest test report:** https://sakanaofthesea.github.io/jeannearte-qa/

This repository contains tests and test documents only. The site's source code is not
public and is not here.

## The site

jeannearte.be is the website of a massage practice in Walhain, Belgium. A visitor reads
the menu and prices, asks for an appointment, orders a gift voucher or gets in touch, in
five languages (French, Dutch, English, Russian, Ukrainian).

I built the site and I maintain it. The owner changes prices, treatments and blog articles
herself through an admin panel, whenever she likes. That fact shapes the tests: content
can go wrong on this site without anyone deploying anything.

## What is tested, and why

| Area | Why this | Spec |
|---|---|---|
| **Prices agree everywhere** | A price is printed in five places: the menu, the home page, the booking form, the voucher list and the data search engines read. The tests contain no prices. They compare the places with each other, so a real price change passes and a half-finished one fails. | [`content.spec.ts`](tests/content.spec.ts) |
| **Booking, up to the send button** | It is what the site is for: treatment, duration, home-visit supplement, day and hour, and a bill that must add up. | [`booking.spec.ts`](tests/booking.spec.ts) |
| **Form validation** | A form that fails quietly loses a customer and nobody finds out. Each test checks the message, the marking for screen readers, where focus lands, and that nothing was sent. | [`forms.spec.ts`](tests/forms.spec.ts) |
| **Five languages** | By address, by the switch, by browser language; and no raw keys or placeholders on any page in any language. | [`language.spec.ts`](tests/language.spec.ts) |
| **Navigation and old addresses** | Links to old addresses live on in messengers and search results. | [`navigation.spec.ts`](tests/navigation.spec.ts) |
| **Links, images, page health** | Articles and images are edited by hand; a page can also load "fine" with a script error. | [`links.spec.ts`](tests/links.spec.ts) |
| **Accessibility basics** | axe-core (WCAG 2.1 A and AA) in light and dark theme, plus keyboard checks a scanner cannot do. | [`accessibility.spec.ts`](tests/accessibility.spec.ts) |
| **Phone layout** | Most visitors of a local business arrive on a phone. Includes a 320 px width and touch target sizes. | [`mobile.spec.ts`](tests/mobile.spec.ts) |

The plan behind this is in [docs/test-plan.md](docs/test-plan.md). The manual cases, each
mapped to its automated test, are in [docs/test-cases.md](docs/test-cases.md).

## What is deliberately not tested

- **Sending any form.** A booking, a contact message or a voucher request e-mails the
  owner and stores data. The live site is not a test environment. These are manual cases
  for a local copy.
- **Sign-in, client accounts, the admin panel, payment.** Never opened, never probed.
- **Other browsers.** Only Chromium is automated (desktop and phone emulation). Three
  browsers would triple the nightly load on a small site. Safari on a real iPhone is a
  manual case, and that is a real gap.
- **The far end of WhatsApp and Google Maps links.** Their form is checked; third parties
  are not requested from CI.
- **Opening hours.** The site publishes none (appointments are requested and confirmed),
  so there is nothing to compare.
- **Visual regression, load, security.**
- **Whether a translation reads well.** The tests catch a missing string, not a bad one.

## Running against a live site without touching it

The owner agreed to automated read-only visits. "Read-only" is enforced, not promised:

- **A write guard.** On this site every read is a GET and every action is a POST. The
  test fixture aborts any request that is not a GET before it leaves the browser, and
  fails the test. See [`tests/support/fixtures.ts`](tests/support/fixtures.ts).
- **No test presses "send" on a valid form.** Validation tests press it on forms that are
  empty or wrong on purpose.
- **Fictional data**, labelled as a test, that never leaves the browser.
- **A slow pace.** One worker, one request every 1.5 seconds, back-off when the server
  says "too many requests", and a tagged user agent so the visits are easy to spot in the
  server log.

## What it found

| Bug | Severity | Status |
|---|---|---|
| [BUG-001](docs/bug-reports/BUG-001-www-address-does-not-reach-the-site.md): `www.jeannearte.be` shows the host's default page over HTTP and has no valid certificate over HTTPS | Major | Open |
| [BUG-002](docs/bug-reports/BUG-002-account-html-not-redirected.md): `/account.html` was the one old address that did not redirect | Minor | **Fixed** 2 Dec 2026 |
| [BUG-003](docs/bug-reports/BUG-003-ended-promotion-still-advertised.md): a November offer is still advertised, and its button leads to the full price | Medium | Open |

All three came from exploratory testing while the suite was being written, not from an
automated check. The first two got a test marked as an expected failure: the run stays
green while the bug is open and turns red the day it is fixed, which is the cue to remove
the marker and keep the test as a regression check. That is what happened to BUG-002: it
was fixed on the site the day it was reported, and its test now passes without a marker.
BUG-001 still has its marker.

The first runs also showed two faults in the suite itself, both fixed:

- It was **too fast**. Requests 0.4 s apart got "429 Too Many Requests" from the host,
  which the link checker reported as broken links. The pace is now set by that limit.
- The accessibility scan ran **before the page had finished appearing**. axe skips hidden
  content, so it reported a clean page it had not looked at. The scan now waits until
  everything is shown. It still finds no violations, and this time that means something.

## Run it

```bash
npm ci
npx playwright install chromium
npx playwright test            # all 80 tests, about 5 minutes at the polite pace
npx playwright test -g CONT    # one area
npx playwright show-report
```

`BASE_URL=http://localhost:8088 npx playwright test` runs the same suite against a local copy.

## How this was made

The tests and documents were written with AI assistance (Claude Code). I maintain the
site they test, I review what goes into this repository, and I answer for it.

Fedor Diachenko
