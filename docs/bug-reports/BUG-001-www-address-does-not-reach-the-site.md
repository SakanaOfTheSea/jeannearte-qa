# BUG-001: `www.jeannearte.be` does not reach the site

| | |
|---|---|
| Severity | **Major**: an address people commonly type shows a default page or a browser error instead of the site |
| Priority | High |
| Status | Open |
| Found | 2 December 2026, exploratory check of redirects while writing `navigation.spec.ts` |
| Environment | Production. Google Chrome 158 on macOS, curl 8.7, OpenSSL |
| Regression test | `NAV-11` in [`tests/navigation.spec.ts`](../../tests/navigation.spec.ts), marked as an expected failure until fixed |

## Summary

The address with `www.` in front resolves to the same server as `jeannearte.be`, but that
server does not serve the site for it:

- over **HTTP** it answers with the hosting company's default "It works!" page;
- over **HTTPS** it presents a certificate that does not cover the `www` name.

Chrome hides half of this. It repairs the HTTPS address by itself, so
`https://www.jeannearte.be/` appears to work there. `http://www.jeannearte.be/` shows the
site in no client that was tested.

People type `www.` out of habit, and directories and older links add it. Those visitors
conclude the business has no working website, or that it is unsafe.

## Steps to reproduce

1. Open a new private browser window.
2. Go to `http://www.jeannearte.be/`.
3. Go to `https://www.jeannearte.be/`.

## Expected result

Both addresses redirect to `https://jeannearte.be/` and show the home page, with no
warning, in every browser.

## Actual result

### What the server sends

![Left: what the server sends for http://www.jeannearte.be/. Right: the site.](screenshots/BUG-001-www-default-page-vs-the-site.png)

*Both panels: Google Chrome 158. Left, with Chrome's automatic switch to HTTPS turned
off, to show the page the server really sends. Right, the site at its working address.
The address strips above the screenshots are annotations.*

Over HTTP, `200 OK` with a placeholder page. Any deeper address, such as
`http://www.jeannearte.be/massage`, answers 404.

```text
$ curl -s http://www.jeannearte.be/ | grep title
<title>It works! Apache httpd</title>
```

Over HTTPS, a certificate for other names:

```text
$ curl -sS -o /dev/null https://www.jeannearte.be/
curl: (60) SSL: no alternative certificate subject name matches target host name 'www.jeannearte.be'

$ openssl s_client -connect www.jeannearte.be:443 -servername www.jeannearte.be </dev/null 2>/dev/null \
    | openssl x509 -noout -ext subjectAltName
X509v3 Subject Alternative Name:
    DNS:jeannearte.be, DNS:jeanneartebe.webhosting.be
```

### What a visitor sees

| Address | Google Chrome 158, as shipped | How it was checked |
|---|---|---|
| `http://www.jeannearte.be/` | **A Chrome error page, not the site.** Chrome tries HTTPS first, the certificate does not fit, and Chrome then refuses to fall back to plain HTTP. | In a normal Chrome window the tab ends on a browser error page. Under automation the navigation ends with `net::ERR_BLOCKED_BY_CLIENT`; with the HTTPS-first behaviour switched off, the same Chrome loads the "It works!" page shown above. The error page itself could not be captured by the automation tools, so it has no screenshot here. |
| `https://www.jeannearte.be/` | **The site**, at `https://jeannearte.be/`. Chrome notices that the certificate fits the name without `www` and redirects by itself. | In a normal Chrome window, and with Playwright. |

Not checked: Safari and Firefox. A screenshot from a real iPhone belongs in this report
before it goes to the hosting company. Any client that does not have Chrome's repair
(curl, link checkers, link-preview bots) is refused over HTTPS, as shown above.

So the site answers at this address in one case only, and only because one browser
compensates for the server.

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
"address not found" is better than a default page or a security warning.

## How it will be verified

Remove the `test.fail` marker from `NAV-11`. The test requests `https://www.jeannearte.be/`
with a plain HTTP client, which has no browser repair to hide behind, and passes only
when it ends on `jeannearte.be` with status 200.
