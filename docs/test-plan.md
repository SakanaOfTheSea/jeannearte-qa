# Test plan: jeannearte.be

| | |
|---|---|
| Product | https://jeannearte.be, the public site of a massage practice in Walhain, Belgium |
| Version of this plan | 1.0, 2 December 2026 |
| Author | Fedor Diachenko (site maintainer) |
| Test cases | [test-cases.md](test-cases.md) |
| Automated suite | [`tests/`](../tests) (Playwright, TypeScript) |

## 1. What the site is for

A visitor comes to do one of four things: read what is offered and what it costs, ask for
an appointment, order a gift voucher, or get in touch. The site is small, but two things
make it worth testing properly:

- **The owner edits it herself.** Prices, treatments and blog articles are changed through
  an admin panel, at any time, without a developer. Content can go wrong without a deploy.
- **The same fact is printed in several places.** A price appears on the menu, on the home
  page, in the booking form, in the gift voucher list and in the data search engines read.
  Every label exists in five languages.

## 2. Scope

**In scope: the public pages, as an anonymous visitor.**

| Page | Address |
|---|---|
| Home | `/` |
| Massage menu and prices | `/massage` |
| Booking form | `/booking` |
| Gift voucher form | `/bon-cadeau` |
| Blog list and articles | `/blog`, `/blog/<article>` |
| Error page | any unknown address |

**Out of scope, and why:**

| Not tested | Reason |
|---|---|
| Sending the booking, contact, voucher or review form on the live site | Each one e-mails the owner and stores data. The live site is not a test environment. Covered by manual cases on a local copy (TC-19). |
| Client sign-in and accounts (`/account` beyond "the page opens") | Would need a real account and a real password on production. |
| The admin panel (`/panel`) | Not public. Never opened, never probed. |
| Online payment (Stripe) for vouchers | Real money, third-party system. |
| E-mails the site sends | Cannot be observed without sending a form. |
| WhatsApp and Google Maps pages behind the contact links | Third parties. The links' form is checked; the far end is not requested. |
| Firefox and Safari, automated | See section 5: a deliberate gap, covered manually. |
| Visual regression, load, security | Different tools and a different agreement with the owner. |
| Opening hours | The site publishes none: appointments are requested, then confirmed by the owner. There is nothing to compare. |

## 3. Risks, and what answers each one

Product risks, most damaging first:

| # | Risk | Likelihood | Impact | Answer |
|---|---|---|---|---|
| R1 | A price differs between two pages after the owner edits one of them | Medium | High: a visitor is quoted one price and billed another | CONT-01 to CONT-07 compare every place a price is printed with the menu, every night |
| R2 | The booking form stops working (script error, calendar does not load) | Low | High: the site's purpose is gone, silently | BOOK-01 to BOOK-06, LINK-05 |
| R3 | A form accepts bad input or fails without telling the visitor | Low | Medium: lost request, owner never knows | FORM-01 to FORM-08 |
| R4 | A language shows missing or raw text after new strings are added | Medium | Medium: looks broken to that audience | LANG-01 to LANG-06 |
| R5 | The phone layout breaks (most visitors are on a phone) | Medium | High | MOB-01 to MOB-07 |
| R6 | A link or image breaks after an article is edited or an image replaced | Medium | Low to medium | LINK-01 to LINK-07 |
| R7 | An old address stops redirecting (links live on in messengers and search results) | Low | Medium | NAV-05, NAV-06, NAV-07 |
| R8 | The site is hard to use with a keyboard or a screen reader | Medium | Medium | A11Y-01 to A11Y-05, plus a manual screen-reader pass (TC-27) |

Risks of the testing itself:

| # | Risk | Answer |
|---|---|---|
| T1 | A test changes production (a real booking, a real e-mail to the owner) | A guard aborts every request that is not a GET, and fails the test. No test clicks "send" on a valid form. Typed data is fictional. |
| T2 | The suite loads a small shared-hosting site too hard | One worker, one request per 1.5 s, back-off on HTTP 429, runs at night. The first full run was too fast and was rate-limited by the host; the pace was set from that. |
| T3 | Tests break when the owner changes content legitimately | Prices are never written in a test: pages are compared with each other. Booking tests search for the first free day instead of assuming a date. |
| T4 | Flaky results over the internet | No fixed sleeps as synchronisation; waits are on conditions. One retry on CI only, and a retried test is reported as flaky, not hidden. |
| T5 | A green accessibility scan is mistaken for "accessible" | Stated in the report and here: axe finds a minority of real problems. Manual cases cover keyboard and screen reader. |

## 4. Test types

| Type | How |
|---|---|
| Functional, end to end | Playwright against the live site, through the UI |
| Data consistency | Pages compared with each other and with the structured data |
| Negative | Form validation with empty and malformed input |
| Localisation | Five languages: by address, by switch, by browser language |
| Link and asset checks | One paced GET per internal page and image |
| Accessibility | axe-core (WCAG 2.1 A and AA) in light and dark theme, keyboard checks |
| Responsive | Phone emulation and a 320 px viewport |
| Exploratory | By hand, while writing the suite: this is where all three reported bugs came from |
| Manual | The cases marked "manual" in [test-cases.md](test-cases.md) |

## 5. Environments

| | |
|---|---|
| Site under test | Production, https://jeannearte.be (there is no public staging). `BASE_URL` points the suite at a local copy instead. |
| Browser, automated | Chromium, current Playwright build |
| Desktop viewport | 1280 × 800 |
| Phone | Pixel 7 emulation (412 × 839, touch, phone user agent), plus a 320 px wide viewport for reflow |
| Languages | French (default), Dutch, English, Russian, Ukrainian |
| Themes | Light and dark |
| Where it runs | A developer machine, and GitHub Actions on each push and once a night |

**Known gap:** only Chromium is automated. Running three browsers would triple the nightly
load on the live site for little gain on a site with no browser-specific code paths. Safari
on a real iPhone, where a local business gets most of its visits, is a manual case (TC-30).

## 6. Test data

- No accounts, no stored data, nothing created on the site.
- Text typed into forms is fictional and says so (`Test Visiteur (QA automatique)`,
  an `example.com` address). It never leaves the browser.
- Prices, treatments and free hours are read from the live site at run time.

## 7. Entry and exit criteria

**Entry (a run may start when):**

- the owner's consent to automated read-only visits is in place (given 2 December 2026);
- the site answers on its home page;
- the tests type-check (`npm run typecheck`).

**Exit (a run is "passed" when):**

- every test passes, or fails only where a known defect is marked as expected
  (`test.fail` with its bug number);
- the write guard recorded zero blocked requests;
- the HTML report is published.

**A run is "failed", and someone looks at it the same day, when** any other test fails.
A failure is triaged into one of three: a defect on the site (write a bug report), a
legitimate content change (update the test), or a problem in the test (fix it and say so).

**Suspension:** if the host answers 429 after back-off, or the owner asks, the nightly
schedule is switched off until the cause is understood.

## 8. Defects

Reported in [`docs/bug-reports/`](bug-reports/), one file each: steps, expected, actual,
evidence, severity, a suggested fix. Severity scale:

| Severity | Meaning here |
|---|---|
| Critical | Visitors cannot book or contact; data loss |
| Major | A main path is broken or misleading for some visitors |
| Medium | Wrong or confusing, with a workaround |
| Minor | Cosmetic or technical, little visitor impact |

A reported defect gets an automated test where one is possible, marked as an expected
failure until the fix is live. The day it is fixed that test turns the run red, the marker
is removed, and the test stays as a regression check.
