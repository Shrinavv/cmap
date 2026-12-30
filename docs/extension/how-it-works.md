# Extension: How it works

This page explains how the extension finds out what a website is doing, step by step.

## What happens when you open a website

1. The browser loads the page's HTML. The HTML pulls in scripts, images, fonts, frames and tracking pixels, many from **other companies**.
2. Those scripts set cookies, write to browser storage and send requests that can carry identifiers (a device ID, sometimes an email).
3. The page may show a cookie banner, forms, and may ask for location or the camera.

All of that is visible from inside the browser. The extension has four pieces that watch it.

## The four pieces

### 1. `hook.js` (inside the page)

Runs at the very start of every page, before the site's own code. It wraps a few browser features so it can tell **that** they were used:

| Feature | What is reported |
|---|---|
| Location (`geolocation`) | That the page asked, and how many times. |
| Camera / microphone / screen capture | That it asked, and which kind. |
| Clipboard read | That it tried. |
| Notification permission | That it asked. |
| Canvas read-back | The size of the image that was read (a common fingerprinting trick). |
| Cookies set by JavaScript (`document.cookie`) | The cookie **name** only. |
| `localStorage` / `sessionStorage` writes | The **key** only. |

It never sends values. It limits itself to 25 reports per feature so a noisy page cannot flood it.

### 2. `content.js` (the page reader)

Runs on every page and frame. It:

- relays what `hook.js` reports,
- scans the page's **forms** and decides what kind of data each field asks for (email, phone, Aadhaar, PAN, date of birth, address, password, and so on) from the field's type, name, label and `autocomplete` value. It never reads what you typed,
- finds the **cookie banner** and notes whether it has Accept, Manage and Reject buttons,
- notices when **you click Accept or Reject** and records the time,
- looks for links about **privacy policy, grievance / DPO, your rights, cookie settings**, and for a DPO or grievance email written on the page,
- checks whether a form that asks for date of birth or age mentions parents, guardians or minors,
- counts the keys in `localStorage` and `sessionStorage`.

It scans after load, again about 3.5 seconds later, and again after big page changes (up to 8 times), because banners and forms often appear late.

### 3. `background.js` (the service worker)

Always listening, even though the browser stops it when idle. It:

- resets a tab's record when a new page starts loading,
- uses `webRequest` (observe-only) to note **every request**: which host, how many calls, the first and last time, whether it is a third party, and whether the address carries identifier-like parameters (`uid`, `cid`, `email`, ...), an email address, a hashed email, or personal field names in a POST body (names only),
- uses `cookies.onChanged` to remember **when each cookie first appeared**, so cookies set during this visit can be told apart from older ones,
- keeps all of this in `chrome.storage.session`, because the worker can be stopped at any time,
- updates the red badge number,
- builds the report when the popup asks.

"Third party" means the host's main domain is different from the website's main domain. The extension uses a short built-in list of two-part endings (like `co.in`) instead of the full public-suffix list, which is good enough for most sites.

### 3b. `channels.js` (request forms, popup only)

When you press "Find grievance contact", the backend crawler looks for a DPO email and for privacy request forms. Some sites (apnews.com, for example) answer the server with an error. Then `popup.js` fetches the privacy page links the report already found (same website only, https only, at most 3 pages, 10 seconds each) using your browser, and `channels.js` looks for links to portals such as OneTrust or TrustArc. It only reads links. Nothing is submitted, and the form opens only when you press **Open form**.

### 4. `analyzer.js` and `rules.js` (the brain)

`rules.js` holds the knowledge, and the two big lists live in `data/` so they are easy to extend (see [data files](data-files.md)):

- about 115 known tracker, ad, analytics, payment, chat and CDN domains, each with a company and a purpose (`data/trackers.js`),
- about 30 cookie name patterns with a company, purpose and plain description (`data/cookie-rules.js`), plus a name-based guess for the rest, marked "guess",
- the form-field detectors,
- the patterns for banners, buttons and links,
- plain labels for the kinds of data and the purposes.

`analyzer.js` takes what was observed and produces the report: data categories, third parties, cookies, the DPDP checks, score and grade. It makes no browser calls, so it is easy to test on its own.

## What happens when you open the popup

1. The popup asks the service worker for a report for the current tab.
2. The worker asks the page to rescan itself, waits about 0.4 seconds, then reads the matching cookies (names and flags only).
3. `analyzer.js` builds the report and the popup draws it.

## The "before consent" timing

This is the most important idea. The extension compares two times:

- when each tracker was first contacted (and when each tracking cookie first appeared), and
- when you first clicked **Accept** or **Reject** on the banner.

A tracker contacted **before** your first choice, or **after** you rejected, is flagged. If you have not clicked anything, every tracker counts as "before any choice".

This is only exact if the extension saw the page **from the start**. If you installed or reloaded the extension and opened the popup on a page that was already open, the report shows a yellow "reload the page" warning.

## Safety of the popup

Everything that comes from a website (host names, cookie names, link addresses) is shown as plain text, never as HTML, so a website cannot inject code into the popup.

Next: [DPDP checks](dpdp-checks.md)
