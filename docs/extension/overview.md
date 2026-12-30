# Extension: Overview

The extension is a small add-on for Chrome, Edge, Brave and other Chromium browsers. It lives in the `extension/` folder. It is plain JavaScript, no build step, no `npm install`.

It is a **Manifest V3** extension. The name shown in the browser is **CMAP - Privacy Report (DPDP)** (version 3.0). It needs **Chrome 111 or newer**.

## What it does

1. **Privacy report for the current website.** It shows the data the page takes, which outside companies receive data, which cookies were set, and a set of DPDP Act checks with a grade from A to E. This works **without an account**.
2. **Cookie manager.** Lists the cookies in your browser with a guessed purpose, lets you search and delete them.
3. **Account tab.** Log in to save reports to your dashboard, sync cookie names, and set the server addresses.
4. **Grievance helpers.** "Find grievance contact" asks the backend to search the site for a DPO or grievance email or a privacy request form. If the server is blocked by the site, the popup reads the site's privacy page itself with your browser. "File a grievance" opens the dashboard form with the domain already filled in.
5. **Badge.** The icon shows a red number: how many tracking-type outside services the current page contacted.

## Files

```
extension/
├── manifest.json     the add-on description, permissions and which scripts run where
├── background.js     service worker: watches network requests and cookie changes per tab, builds reports
├── hook.js           runs inside the page: sees location, camera/mic, clipboard, canvas reads, JS cookies, storage writes
├── content.js        reads forms, the cookie banner, privacy / grievance links; notices Accept / Reject clicks
├── data/             DATA ONLY: trackers.js (known tracker hosts) and cookie-rules.js (known cookies)
├── rules.js          domain, tracker and cookie functions, form-field detectors, banner and link patterns
├── analyzer.js       turns what was seen into the report, DPDP checks and score
├── channels.js       finds privacy request forms (OneTrust etc.) in a page your browser fetched
├── popup.html        the popup window (three tabs)
├── popup.js          the popup logic
├── auth.js           login and every call to the backend
└── styles.css        looks
```

The files in `data/`, `rules.js`, `analyzer.js` and `auth.js` are plain scripts that attach themselves to one shared object called `CMAP`. That is how three different places (service worker, page script, popup) can share the same code without a build tool.

## Permissions it asks for (`manifest.json`)

| Permission | Why |
|---|---|
| `cookies` | Read cookie names and flags (never values for the report) and delete cookies in the Cookies tab. |
| `storage` | Remember your login token and server addresses (`storage.local`), and each tab's observations while the service worker sleeps (`storage.session`). |
| `tabs` | Know the address of the tab you are looking at. |
| `webRequest` | **Observe** (not block, not change) the requests a page makes. This is how third parties are found. |
| `webNavigation` | Know when a new page starts loading, so each visit starts with a clean slate. |
| `<all_urls>` (host permission) | Needed for all of the above on every website. |

Because it can see which websites you visit and what they load, only install it from code you trust and have read. All analysis happens **inside your browser**. Nothing is sent anywhere unless you press **Save to dashboard**, **Sync**, or **Find grievance contact**.

## What is stored where

- **`chrome.storage.session`** (cleared when the browser closes): per-tab observations (host names contacted, counts, times, form field *types*, banner info) and the time each cookie first appeared. No cookie values, no text you typed.
- **`chrome.storage.local`**: your `token`, `user`, and optional `backendUrl` / `dashboardUrl`. Removed on Logout (the addresses stay).
- **Backend** (only when you press a button): a summary of the report, or cookie names with purpose labels.

Next: [How it works](how-it-works.md)
