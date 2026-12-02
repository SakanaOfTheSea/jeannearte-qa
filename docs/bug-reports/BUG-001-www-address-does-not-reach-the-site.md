# BUG-001: `www.jeannearte.be` does not reach the site

| | |
|---|---|
| Severity | **Major**: part of the audience cannot reach the site, and what they see instead looks unsafe or broken |
| Priority | High |
| Status | Open |
| Found | 2 December 2026, exploratory check of redirects while writing `navigation.spec.ts` |
| Environment | Production. Chromium 159 (Playwright 1.65), curl 8.7, OpenSSL |
| Regression test | `NAV-11` in [`tests/navigation.spec.ts`](../../tests/navigation.spec.ts), marked as an expected failure until fixed |

## Summary

The address with `www.` in front resolves to the same server as `jeannearte.be`, but that
server does not serve the site for it:

- over **HTTP** it answers with the hosting company's default "It works!" page, in every browser;
- over **HTTPS** it presents a certificate that does not cover the `www` name. Chrome
  quietly recovers by redirecting to the bare domain. Browsers without that rescue
  (Safari, Firefox) stop at a security warning.

People type `www.` out of habit, and directories and older links add it. Those visitors
conclude the business has no working website, or that it is unsafe.

## Steps to reproduce

1. Open a new private browser window.
2. Go to `http://www.jeannearte.be/`.
3. Go to `https://www.jeannearte.be/` in Chrome, then in Safari or Firefox.

## Expected result

Both addresses redirect to `https://jeannearte.be/` and show the home page, with no
warning, in every browser.

## Actual result

**Step 2, HTTP: a placeholder page instead of the site.** The server answers `200 OK`
with a page that is not the site. Any deeper address, such as
`http://www.jeannearte.be/massage`, answers 404.

![What http://www.jeannearte.be/ shows](screenshots/BUG-001-http-www-default-page.png)

```text
$ curl -s http://www.jeannearte.be/ | grep title
<title>It works! Apache httpd</title>
```

**Step 3, HTTPS: the certificate does not cover the name.**

```text
$ curl -sS -o /dev/null https://www.jeannearte.be/
curl: (60) SSL: no alternative certificate subject name matches target host name 'www.jeannearte.be'

$ openssl s_client -connect www.jeannearte.be:443 -servername www.jeannearte.be </dev/null 2>/dev/null \
    | openssl x509 -noout -ext subjectAltName
X509v3 Subject Alternative Name:
    DNS:jeannearte.be, DNS:jeanneartebe.webhosting.be
```

| Browser | What happens at `https://www.jeannearte.be/` | Verified |
|---|---|---|
| Chromium 159 | Lands on `https://jeannearte.be/`. Chrome notices that the certificate fits the name without `www` and redirects by itself. | Yes, with Playwright |
| Safari, Firefox | A full-page security warning; the site is one "advanced, proceed anyway" away. | Not captured here. Neither browser has Chrome's rescue, and both refuse a certificate whose names do not match. A screenshot from a real iPhone should be added before this goes to the host. |
| Any HTTP client (curl, link checkers, some preview bots) | Connection refused, as above. | Yes |

So the site works at this address only by a kindness of one browser.

## Analysis

DNS has a record for `www` pointing at the right server, so the name was meant to work:

```text
$ dig +short jeannearte.be www.jeannearte.be
188.208.36.211
188.208.36.211
```

Two things are missing on the hosting side: the name is not attached to the site (so the
server falls back to its default page), and the certificate was issued without it.

## Suggested fix

1. In the hosting control panel, add `www.jeannearte.be` as an alias of the site.
2. Reissue the certificate so that it covers both names.
3. Redirect `www` to the bare domain with a 301, so one address stays the canonical one.

If `www` is not wanted at all, the alternative is to delete its DNS record: a clear
"address not found" is better than a security warning.

## How it will be verified

Remove the `test.fail` marker from `NAV-11`. The test requests `https://www.jeannearte.be/`
and passes only when it ends on `jeannearte.be` with status 200.
