# Known limits

These are things that are missing, half done, or unsafe in the code right now. This list is here so a tester is not surprised. It is not a list of crashes.

## What the report can and cannot tell you

### It is the browser's view only

The extension sees what a page does inside your browser: requests, cookies, forms, storage, banner, links. It **cannot** see what the website's own servers do with your data, who they share it with later, or what the privacy policy actually promises. The policy text is not read or judged.

### Heuristics, not verdicts

- The tracker list (about 115 domains) and the cookie database (about 30 patterns) are small and written by hand. Many real trackers will show as "Unclassified third party", and unknown cookies are labelled "(guess)". **A cookie classified only by its name is never used for a Concern or the score.** See [methodology](methodology.md).
- "Needs consent" is a simplification by purpose (analytics, advertising, session recording, social). The real rule depends on the website's purpose and legal basis.
- Cookie banners are found by looking for common names and structures. Banners inside iframes or shadow DOM (used by some consent tools) are not found, and Accept / Reject clicks on them are not seen.
- "No privacy / grievance / rights link found" only means none was on **this page**. It may be on another page. These are shown as warnings, not failures.
- Form fields are recognised from their type, name, label and autocomplete hint. Unusual names can be missed or mislabelled. What you type is never read.
- Third party detection uses the last two parts of a host name, plus a short list of endings like `co.in`. It can be wrong for unusual domains.
- Canvas fingerprinting is flagged from small canvas read-backs. This can be a false alarm.

### "Before consent" needs a clean start

The timing is only exact if the extension saw the page load from the beginning. On a tab that was open before you installed or reloaded the extension, the report shows a "reload the page" warning and may miss early requests. Cookies that already existed from earlier visits are not counted as set during this visit, but cookies created while the extension was off cannot be told apart.

### The score is indicative

The words on screen are **OK / Check / Concern** (saved internally as pass / warn / fail). The grade is `100 - 18 per Concern - 7 per Check`. It is a simple readiness indicator, not a legal rating.

### The law timing

The DPDP Rules, 2025 were notified on 14 November 2025. The main notice and consent duties for companies apply about 18 months later (around May 2027). Until then the report shows readiness, not a breach. The section numbers used (s.5, s.6, s.8, s.9, s.11-13) should be checked by a lawyer or your guide before the report is presented as compliance advice. The DPDP Act has no "sensitive personal data" class; the "high risk" colours are this tool's own ranking.

## Manifest V3 limits

- The service worker is stopped by the browser when idle. The extension keeps its notes in `chrome.storage.session` and saves them about 0.3 seconds after each change. A stop in that moment can lose the last few requests.
- Request bodies are only partly visible: form data, small JSON and form-encoded bodies, and only the field **names** are checked, only for third-party requests.
- `webRequest` over all websites is a powerful permission. It may get extra review on the Chrome Web Store.
- Only Chromium browsers (Chrome, Edge, Brave) version 111 or newer. Firefox and Safari are not supported.

## Things that are not finished

### Cookie choices: what is and is not recorded

- The extension records a choice only when it sees a click on a banner button it recognises, and only on the top page. Banners inside iframes or shadow DOM (some consent tools) are not seen, so nothing is recorded for them.
- It reads the button's words ("Accept all", "Reject", "Only necessary"...). A button with unusual words, or a "Save my settings" button, is not recognised. Choose "Manage" style choices are not recorded.
- Recording only happens if you are logged in and either turned on "Record my cookie choices" or pressed "Record my cookie choice". It is off by default because it sends the website name.
- If the free server is asleep at that moment, the automatic send can fail. The report then says "could not record", and the button retries.
- **Withdraw** marks your own record only. A website is never told and its cookies are not removed by it.
- It records what **you clicked**. It is not a legal consent register and does not prove what the website did with it.

### The dashboard does not auto-refresh

After a save, a sync or an admin reply, reload the page to see changes.

### The backend address is written in two places

- `dashboard/.env` or the host's settings (`VITE_API_URL`). The code default is `http://localhost:5000/api`.

### Expired login in the dashboard

Tokens last 7 days. When one runs out, the dashboard now logs you out and sends you to the login page with a short message.

### The extension's cookie Delete does not touch the server copy

Delete only removes the cookie from the browser. The synced list on the server stays until the next sync replaces it.

### No automatic tests, no linter, no LICENSE file

No automatic tests and no linter.

## Things you can now do (added in this version)

- **Delete your account:** the dashboard has an **Account** page, and the extension's Account tab has **Delete my account**. Both ask for your password. See [PRIVACY.md](../PRIVACY.md).
- **See why something failed:** the dashboard and the extension show a plain message for "server asleep", "no internet", "too many tries" and "login ended".
- **Health check:** `GET /health` tells you if the server is awake (see [api.md](backend/api.md#get-health)).

## Safety gaps to know about

If you plan to put this on the internet, fix these first.

1. **Login token is kept in `localStorage`** in the dashboard. Any script running on that page could read it.
2. **Limits are simple.** Login (10 tries per 15 minutes per IP address), sign-up (5 per hour per IP address), account deletion (5 per 15 minutes) and complaints (5 per person per 24 hours) are limited. The counters live in the server's memory, so a restart (including Render waking up) resets them. Passwords must be 8 or more characters. **Email addresses are not verified**: anyone can register with an address that is not theirs. Fixing that needs a real email service.
3. **The grievance crawler sends real emails** to real addresses. Guessed addresses (`grievance@`, `dpo@`, `privacy@`, `support@`) are used when nothing better is found.
4. **Request-form detection is pattern based.** It can miss a form that is built by JavaScript or hidden behind a button, and a low-confidence result can be wrong. A site (or someone who edits its page) could point a "request" link anywhere, so the popup shows the web address and only opens it when you press the button. Nothing is submitted for you. Some sites (for example apnews.com) refuse the server's crawler; the popup then tries the privacy pages it saw in your browser (at most 3 pages of the same website, using your normal browser session). A page that builds its text with JavaScript can still be missed.
5. **The email crawler accepts broken HTTPS certificates.**
6. **Emails are sent with `EMAIL_USER`** as the sender, and the code is tied to Gmail.
7. **Any browser extension can call the API** unless you set `EXTENSION_ID` in `.env`. Any logged-in user can start the contact crawler (one search per 10 seconds each).
8. **The extension asks for access to all websites** and can see which sites you visit. Everything is analysed locally and only sent to the backend when you press a button. Saved reports contain the website's name and a summary of its trackers, so they reveal which sites you visited. Treat the database as private data.
9. **Old rows may contain cookie values.** Versions before the reports feature stored a truncated `value` for each cookie. New syncs never do, but old rows stay until you wipe them (see [database](backend/database.md#starting-fresh)).
10. **Domain summary is shared.** `GET /reports/domain/:domain` returns counts and top tracker names combined from all users' saved reports (no user details).

## What was fixed compared with the old version

For anyone who read an older copy of this page:

- Any logged-in user could change any grievance. Now `PUT /consent/grievance/:id` is **admin only**.
- Registering `admin@cmp.com` gave admin. That shortcut is **removed**; use `scripts/makeAdmin.js`.
- Withdraw did not check the owner. It now **only works on your own** consents.
- Cookie **values** were uploaded. They are **no longer sent or stored**.
- The cookie sync copied any field the client sent. It now keeps **only a fixed list of fields**.
- CORS accepted every origin. It now uses an **allow-list** (`CORS_ORIGINS`, `EXTENSION_ID`).
- Complaint text went into the email as raw HTML. It is now **escaped**.
- The extension inserted cookie names with `innerHTML`. It now uses **plain text only**.
- **Delete all filtered** worked on an empty search. It now needs a search word and a **confirmation**.
- A deleted user's old token crashed a request. It now gives a normal **401**.
- The debug lines in `routes/consent.js` are **removed**.
- `background.js` was never loaded. It is now a working **service worker**.

## Behaviour to be aware of (not bugs)

- Sync **replaces** the whole saved list every time.
- The first line of the backend log says `MongoDB Atlas connected` even for local MongoDB.
- Cookie purposes come from a bundled list and name guesses.
- `validator` and `hooks/useAuth.js` are present but unused.
- Emails are compared in lower case. Accounts made earlier with capital letters need to be re-registered.

