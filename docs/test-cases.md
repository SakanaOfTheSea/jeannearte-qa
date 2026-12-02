# Test cases: jeannearte.be

30 cases a person can run by hand, each mapped to the automated test that runs it every
night. Where no automated test exists the last column says "manual" and why.

- **Start state for every case:** a new private browser window, French browser language,
  desktop width, unless the case says otherwise.
- **Priority:** High = run before every change goes live. Medium = run weekly and before
  larger changes. Low = run monthly.
- **Automated by:** the IDs are the first word of each test title in [`tests/`](../tests),
  so `npx playwright test -g "CONT-02"` runs that one.

## Navigation

| ID | Title | Steps | Expected result | Priority | Automated by |
|---|---|---|---|---|---|
| TC-01 | Header and footer navigation | 1. Open `/`. 2. In the header click "Carte des massages", then "Blog", then the "Réserver" button, then the logo. 3. In the footer click, one at a time: Carte des massages, Réserver, Bon cadeau, Blog, Mon espace. | Each click opens the page it names (`/massage`, `/blog`, `/booking`, `/bon-cadeau`, `/account`); the logo returns to `/`. Each page has its own heading and tab title. | High | NAV-01 to NAV-04 · `navigation.spec.ts` |
| TC-02 | Old and mistyped addresses | 1. Open `/massage.html`. 2. Open `/massage/back-massage`. 3. Open `/cette-page-n-existe-pas`. | 1. Redirects to `/massage`. 2. Lands on `/massage#back-massage` with "Massage du dos" in view and its description open. 3. A "Page introuvable" page (HTTP 404) with links to the home page, the menu and the booking form. | Medium | NAV-05, NAV-06, NAV-07, NAV-12 (known defect [BUG-002](bug-reports/BUG-002-account-html-not-redirected.md)) |
| TC-03 | From a treatment to the booking form | 1. Open `/massage`. 2. Under "Massage des jambes" click "Réserver". 3. Go back to `/`, and in the card "Soins & Massages" click "Massage visage, cou et décolleté". | 2. `/booking` opens with "Massage des jambes" already chosen and on the bill. 3. `/massage` opens at that treatment, description open. | High | NAV-08, NAV-09 |
| TC-04 | The `www` address | 1. Open `https://www.jeannearte.be/`. 2. Open `http://www.jeannearte.be/`. | Both arrive at `https://jeannearte.be/` with no browser warning. | High | NAV-11 (known defect [BUG-001](bug-reports/BUG-001-www-address-does-not-reach-the-site.md)) |
| TC-05 | Blog: list, article, back | 1. Open `/blog`. 2. Click the first article. 3. Click the "Blog" link at the top of the article. | 2. The article opens under the same title as in the list. 3. Back on the list. | Medium | NAV-10 |

## Languages

| ID | Title | Steps | Expected result | Priority | Automated by |
|---|---|---|---|---|---|
| TC-06 | Each language by address | For `nl`, `en`, `ru`, `ua`: open `/?lang=<code>`. | The whole page is in that language, including the browser tab title and the "Réserver" button. The language button in the header shows the code. | High | LANG-01 · `language.spec.ts` |
| TC-07 | Switching language | 1. Open `/massage`. 2. Open the language button (FR) and choose English. 3. Click "Blog" in the header. 4. Switch back to Français. | 2. The page translates without reloading and stays on the menu; the address ends in `?lang=en`. 3. The blog opens in English. 4. French again. | High | LANG-02, LANG-03 |
| TC-08 | First visit follows the browser language | 1. Set the browser language to Dutch; open `/` in a new private window. 2. Repeat with Ukrainian. 3. Repeat with German. | 1. Dutch. 2. Ukrainian. 3. French (German is not offered). | Medium | LANG-04 |
| TC-09 | No untranslated text | In each of the five languages, read the five main pages top to bottom. | No text left in another language by mistake, no technical keys (`home.form_name`), no `undefined`, no `{placeholders}`. | Medium | LANG-06 finds keys and placeholders. A wrong but well-formed translation needs a reader of that language: **manual**. |

## Prices and business details

| ID | Title | Steps | Expected result | Priority | Automated by |
|---|---|---|---|---|---|
| TC-10 | A price is the same wherever it is printed | 1. On `/massage` note each treatment, duration and price. 2. Compare with the card on `/`. 3. Compare with the treatment and duration options on `/booking`. 4. Compare with the list "Que souhaitez-vous offrir ?" on `/bon-cadeau`. 5. Open `/massage` in each of the other four languages. | Same treatments, durations and prices in all four places. During a promotion the voucher list shows the reduced price "au lieu de" the menu price. In another language only the words (and, in Dutch, the place of the € sign) change, never the numbers. | High | CONT-01 to CONT-04, CONT-07 · `content.spec.ts` |
| TC-11 | Home-visit supplement | Read the supplement on `/` (card, last line), on `/massage` ("Massage à domicile") and on `/booking` (step 2, "À domicile"). | The same amount three times. | High | CONT-06 |
| TC-12 | Contact details | On each main page read the footer: phone, e-mail, address, company number. Click the phone, e-mail and WhatsApp links. Click "Itinéraire" on the home page. | Identical on every page. The phone link dials the number shown, WhatsApp opens a chat with that number, the e-mail link uses the address shown, the map opens at Rue de Sart 9, Walhain. | High | CONT-08, CONT-09 check the links' form. Opening WhatsApp and Maps themselves: **manual**. |
| TC-13 | Data for search engines | View the page source of `/massage` and `/`; find the `application/ld+json` blocks and the `hreflang` links. Open `/sitemap.xml`. | Prices in the data equal the prices on the page. Five language versions plus a default are announced. Every address in the sitemap opens. | Low | CONT-05, LANG-05, LINK-06 |
| TC-14 | An advertised offer is honoured | 1. Read the blog for any article that announces a discount. 2. Follow its button to the order page. | The price asked matches the article, or the article says clearly that the offer has ended. | High | **Manual**: judging what an article promises needs a reader. See [BUG-003](bug-reports/BUG-003-ended-promotion-still-advertised.md). |

## Booking

| ID | Title | Steps | Expected result | Priority | Automated by |
|---|---|---|---|---|---|
| TC-15 | Treatment and duration | 1. Open `/booking`. 2. Choose "Massage corps entier". 3. Choose each duration in turn. | A treatment is preselected on arrival. The bill "Votre demande" shows the chosen treatment, duration and price; the total follows each change. | High | BOOK-01, BOOK-02 · `booking.spec.ts` |
| TC-16 | Home visit | 1. In step 2 choose "À domicile". 2. Choose "Walhain" again. | 1. An address field appears; the bill gains a "Supplément à domicile" line and the total rises by exactly that amount. 2. Field and line disappear, total is back. | High | BOOK-03 |
| TC-17 | Day and hour | 1. In step 3 look at the week shown. 2. Click "Suivante", then "Précédente". 3. Choose a free day, then a free hour. | 1. Days already over cannot be chosen. 2. The week moves by seven days and back. 3. Day and hour appear on the bill. | High | BOOK-04, BOOK-05 |
| TC-18 | A complete request, not sent | Fill everything with invented details and tick the consent box. **Do not press "Envoyer la demande".** | The bill is complete, the button is active, and nothing has been sent (browser network tab: no POST request). | High | BOOK-06 |
| TC-19 | Sending a request, end to end | **On a local copy of the site only.** Complete a request and send it. | A receipt replaces the form. The owner's address receives the request, the visitor's address receives an acknowledgement, the hour shows as taken for the next visitor. | High | **Manual, never on the live site**: a real request e-mails the owner and takes an hour out of her calendar. |

## Form validation

| ID | Title | Steps | Expected result | Priority | Automated by |
|---|---|---|---|---|---|
| TC-20 | Booking form, incomplete | 1. Open `/booking` and press "Envoyer la demande" at once. 2. Type a name and `pas-une-adresse` as e-mail; press it again. 3. Choose "À domicile", leave the address empty; press it again. | 1. Messages under hour, name, e-mail and consent; a summary by the button; focus moves to the first thing to fix. 2. A different message for a malformed e-mail than for a missing one. 3. A message asking for the address. In all three: nothing is sent. | High | FORM-01, FORM-02, FORM-03 · `forms.spec.ts` |
| TC-21 | Contact form, incomplete | 1. On `/`, in "Contactez Jeanne", press "Envoyer" with the form empty. 2. Type one letter in "Nom". 3. Fill name and message, type `visiteur@sans-domaine` as e-mail, press "Envoyer". 4. With messages on screen, switch the site to English. | 1. Three messages; focus in "Nom". 2. That message disappears, the others stay. 3. Only the e-mail is flagged. 4. The messages are now in English. Nothing is sent. | Medium | FORM-04, FORM-05, FORM-06, FORM-08 |
| TC-22 | Gift voucher form, incomplete | On `/bon-cadeau` press "Demander ce bon cadeau" with the form empty. | Messages for the choice, "De la part de" and the e-mail; none for the optional fields. Nothing is sent. | Medium | FORM-07 |

## Links, images, page health

| ID | Title | Steps | Expected result | Priority | Automated by |
|---|---|---|---|---|---|
| TC-23 | No dead links, no missing images | On each main page click every link once; scroll to the bottom; open each "En savoir plus" on the menu. | Every link opens a page or the right spot on a page. Every image appears. | Medium | LINK-01 to LINK-04, LINK-07 · `links.spec.ts` |
| TC-24 | Pages load cleanly | Open each main page with the browser's developer console open; scroll to the bottom. | No errors in the console, no failed requests in the network tab. | Medium | LINK-05 |

## Accessibility

| ID | Title | Steps | Expected result | Priority | Automated by |
|---|---|---|---|---|---|
| TC-25 | Automated scan | Run axe (browser extension) on each main page, in light and in dark theme. | No WCAG 2.1 A or AA violation. | Medium | A11Y-01, A11Y-02 · `accessibility.spec.ts` |
| TC-26 | Keyboard only | Without a mouse: 1. On `/` press Tab once, then Enter. 2. On `/booking` choose a treatment with the arrow keys, reach every field with Tab, tick the consent box with Space. 3. Open the language menu with Enter, close it with Escape. | 1. A "Aller au contenu" link appears first and jumps past the header. 2. Everything is reachable and operable; the focused element is always visibly outlined. 3. Opens and closes. | Medium | A11Y-03, A11Y-04, A11Y-05 |
| TC-27 | Screen reader | With VoiceOver (macOS or iOS) or NVDA, complete the booking form up to the send button, and trigger the validation messages. | Every control is announced with its label and state; the bill and the validation messages are announced when they change. | Medium | **Manual**: what a screen reader actually says cannot be asserted from markup alone. |

## Phone

Run on a phone, or in the browser's device mode at 412 px wide.

| ID | Title | Steps | Expected result | Priority | Automated by |
|---|---|---|---|---|---|
| TC-28 | Layout fits the screen | Open each main page; scroll top to bottom. Repeat at 320 px wide. | No sideways scrolling, no text cut off, nothing overlapping. | High | MOB-01, MOB-07 · `mobile.spec.ts` |
| TC-29 | Phone menu | 1. On `/` tap "Menu". 2. Tap "Carte des massages". 3. Open the menu again and choose English. | 1. The menu opens with the pages, five languages and the phone number; the desktop bar is not shown. 2. The menu page opens, menu closed. 3. The site is in English. "Réserver" is visible in the header throughout. | High | MOB-02, MOB-03, MOB-04 |
| TC-30 | Booking by touch | 1. On `/booking` choose a treatment, a day and an hour with a finger. 2. Tap into the name field. 3. Repeat step 2 on a real iPhone in Safari. | 1. Each choice is easy to hit and registers at the first tap. 2. and 3. The page does not zoom in when a field gets focus. | High | MOB-05, MOB-06 check target sizes and text size in Chromium's emulation. A real iPhone: **manual**. |

## Coverage at a glance

| Area | Cases | With an automated test | Manual only |
|---|---|---|---|
| Navigation | TC-01 to TC-05 | 5 | none |
| Languages | TC-06 to TC-09 | 4 (TC-09 in part) | none |
| Prices and details | TC-10 to TC-14 | 4 (TC-12 in part) | TC-14 |
| Booking | TC-15 to TC-19 | 4 | TC-19 |
| Form validation | TC-20 to TC-22 | 3 | none |
| Links and health | TC-23, TC-24 | 2 | none |
| Accessibility | TC-25 to TC-27 | 2 | TC-27 |
| Phone | TC-28 to TC-30 | 3 (TC-30 in part) | none |
| **Total** | **30** | **27** | **3** |
