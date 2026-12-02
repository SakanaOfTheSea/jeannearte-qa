# BUG-003: a November offer is still advertised in December, and its button leads to the full price

| | |
|---|---|
| Severity | **Medium**: nothing is technically broken, but a visitor is shown one price and asked for double |
| Priority | High: it is live now, it concerns money, and the fix takes minutes |
| Status | Open |
| Found | 2 December 2026, exploratory reading of the blog while writing the link checks |
| Environment | Production, any browser (screenshots: Google Chrome 158). French version of the blog |
| Type | Content defect |
| Regression test | None automated: see "Why there is no automated test" |

## Summary

The blog article "OFFRE SPÉCIALE NOVEMBRE – BON CADEAU À -50 %" (10 November 2026) offers
a 100 € gift voucher for 50 €, "en novembre". It is still the second article on the blog,
with two buttons that lead to the order page. November is over: the order page now asks
the full 100 € for the same voucher, and nothing on either page says the offer has ended.

## Steps to reproduce

On or after 1 December 2026:

1. Open `https://jeannearte.be/blog`.
2. Open the article "OFFRE SPÉCIALE NOVEMBRE – BON CADEAU À -50 %".
3. Read the offer, then press "Commander le bon cadeau".
4. On the order page, open "Que souhaitez-vous offrir ?" and find the 80-minute
   full-body massage the article describes.

## Expected result

One of:

- the article states that the offer has ended (and its order buttons are gone), or
- the article is no longer listed.

## Actual result

The article reads as a current offer:

> En novembre, profitez d’une offre exceptionnelle :
> Un bon cadeau d’une valeur de 100 € pour seulement 50 € !

![The article, as shown on 2 December](screenshots/BUG-003-article-offer.png)

*Google Chrome 158, the site's dark theme. The red frames and the address strip are annotations.*

Its button opens the order page, where the same voucher is listed at 100 € and no
promotion is shown:

![The order page on 2 December: full price](screenshots/BUG-003-order-page-full-price.png)

*The same voucher, chosen in the list: 100 €, on the form and on the voucher preview.*

The site's own promotion feed confirms that no promotion is running. The order page
requests it on every load:

```text
GET /api/voucher-promo.php  →  {"ok":true,"promos":[],"promo":null,"amounts":false}
```

## Impact

- A visitor who follows the article in December expects to pay 50 € and is asked for 100 €.
  The likely outcomes are an abandoned order or an awkward message to the owner.
- The only clue is the word "novembre" in the title. The article does not give an end
  date, so "is it still on?" is a fair question in the first days of December.
- The same will happen after every future promotion: the price on the order page goes
  back to normal by itself, the article announcing the offer does not.

## Suggested fix

Now: add one line at the top of the article ("Offre terminée fin novembre 2026") and
remove the two order buttons, or unpublish the article.

To stop it recurring: when an article is written for a promotion, give the article the
promotion's last day, and have the page show an "offer ended" note by itself after it.

## Why there is no automated test

Deciding that an article *promises a price* means reading it. A test that searched
articles for "-50 %" would be guessing, and would fail on an article that merely looks
back at an old offer. This stays a manual check (case TC-14 in
[test-cases.md](../test-cases.md)), run on the first day after each promotion ends.
