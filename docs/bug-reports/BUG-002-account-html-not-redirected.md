# BUG-002: `/account.html` is served as a second copy of the page instead of redirecting

| | |
|---|---|
| Severity | **Minor**: no visitor is blocked; the cost is a duplicate address and an inconsistent rule |
| Priority | Low |
| Status | Open |
| Found | 2 December 2026, while extending the redirect check `NAV-05` from two old addresses to all of them |
| Environment | Production. curl 8.7, Google Chrome 158 |
| Regression test | `NAV-12` in [`tests/navigation.spec.ts`](../../tests/navigation.spec.ts), marked as an expected failure until fixed |

## Summary

The site moved from `page.html` addresses to clean ones (`/massage`, `/blog`), and each old
address answers with a permanent redirect to the new one. One page was left out:
`/account.html` still answers `200 OK` with the full page, so the client area exists at
two addresses.

## Steps to reproduce

1. Request each old address without following redirects, for example:
   `curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" https://jeannearte.be/<page>.html`
2. Compare the answers.

## Expected result

Every old `.html` address answers `301` with the clean address as its target.

## Actual result

| Address | Status | Redirects to |
|---|---|---|
| `/index.html` | 301 | `/` |
| `/massage.html` | 301 | `/massage` |
| `/blog.html` | 301 | `/blog` |
| `/bon-cadeau.html` | 301 | `/bon-cadeau` |
| **`/account.html`** | **200** | nothing: the page itself is served |

![The client area served at /account.html](screenshots/BUG-002-account-html-served.png)

*The sign-in page as served at `https://jeannearte.be/account.html` (Google Chrome 158,
the site's dark theme). The address strip above the screenshot is an annotation; a
browser screenshot cannot show a status code, so the table above is the evidence.*

## Impact

- Two addresses for one page. Search engines are told the canonical address in the page,
  so the ranking cost is small, but shared links and bookmarks can now differ.
- The redirect rule has a silent exception. The next page added to the site may be
  forgotten the same way, and nothing would say so. (The automated test now does.)

Related observation, not a defect on its own: `/404.html` opened directly answers `200`
with the "Page introuvable" text. Unknown addresses correctly answer `404` (test `NAV-07`).

## Suggested fix

Add `/account.html` to the same redirect rule as the other pages, target `/account`.
Better: make the rule generic ("any existing `<name>.html` redirects to `/<name>`") so it
cannot miss a page again.

## How it will be verified

Remove the `test.fail` marker from `NAV-12`, and move `/account.html` into the list that
`NAV-05` checks.
