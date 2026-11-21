# Known limits

These are things that are missing, half done, or unsafe in the code right now. This list is here so a tester is not surprised. It is not a list of crashes.

## Things that are not finished

### The Withdraw Consent button does nothing

On the Consent page, the button calls an empty function (`onWithdraw={() => {}}`). Also, no screen creates consents, so the "Your Active Consents" list is normally empty. The backend URLs for recording and withdrawing consent work (see [api.md](backend/api.md)), but only when called directly.

### The extension is not live

It reads cookies when the popup opens, and does not update while open. Syncing is only done when you click the button. `extension/background.js` exists but is not listed in `manifest.json`, so it never runs.

### The dashboard does not auto-refresh

After a sync or an admin reply, reload the page to see changes.

### The backend address is written in two files

- `dashboard/src/api/client.js` (`baseURL`)
- `extension/auth.js` (`BACKEND_URL`)

Both say `http://localhost:5000/api`. Changing the backend `PORT` or hosting it elsewhere needs a change in both files by hand. There is no setting for it.

### Expired login is not handled

Tokens last 7 days. When one runs out, requests fail but the dashboard and extension still look logged in. Log out and in again.

### The extension's Delete does not touch the server copy

Delete only removes the cookie from the browser. The synced list on the server stays until the next sync replaces it.

### Leftover debug output

`backend/routes/consent.js` prints `--- DEBUG IMPORT CHECK ---` lines at start. `background.js` and the extension print console messages.

### No automatic tests, no linter, no LICENSE file

`package.json` says ISC, but there is no `LICENSE` file in the repo.

## Safety gaps to know about

If you plan to put this on the internet, fix these first.

1. **Any logged-in user can change any grievance.** `PUT /api/consent/grievance/:id` does not check for the admin role. Only the list URL (`GET /consent/admin/grievances`) checks. The dashboard hides the button, but the API is open.
2. **Anyone can become admin.** Registering with the email `admin@cmp.com` gives the admin role, with no check that you own that address.
3. **Withdraw does not check the owner.** `POST /consent/withdraw` changes any consent id you send.
4. **Cookie values are stored on the server.** Values are cut to 100 characters, but session cookies and tokens can still be in that part. Anyone with database access or a user's login can read them. Treat the database as private data.
5. **Login token is kept in `localStorage`** in the dashboard. Any script running on that page could read it.
6. **No limit on login tries and no password rules.** Any password length works.
7. **CORS accepts every origin** (`cors({ origin: true })`).
8. **The email crawler accepts broken HTTPS certificates**, and sends text typed by users into an email as HTML without cleaning it.
9. **The grievance crawler sends real emails** to real addresses. Guessed addresses (`grievance@`, `dpo@`, `privacy@`, `support@`) are used when nothing better is found.
10. **Emails are typed with `EMAIL_USER`** as the sender, and the code is tied to Gmail.
11. **The extension asks for access to all websites** and has no "are you sure" before deleting.

## Behaviour to be aware of (not bugs)

- Sync **replaces** the whole saved list every time.
- The first line of the backend log says `MongoDB Atlas connected` even for local MongoDB.
- The cookie descriptions on the dashboard are guesses from the name.
- `validator` and `hooks/useAuth.js` are present but unused.
- Only Chromium browsers were considered for the extension.
