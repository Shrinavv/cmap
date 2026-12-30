# Testing the whole project

This page walks you through testing CMAP from nothing. It works on Windows, macOS and Linux. The parts below are done by hand. Part 0 shows the automatic tests that check the code for you.

## Part 0: Automatic tests (2 minutes)

These check the report logic, the tracker and cookie lists, the rate limiter, consent recording and account deletion. They need no database and no internet.

1. Install Node 18 or newer.
2. Install the backend packages once (some tests load backend code):
   ```
   cd backend
   npm install
   cd ..
   ```
3. In the project root, run:
   ```
   npm test
   ```
4. You should see a summary ending with `# fail 0`. If something fails, the name of the test says what broke.

The same tests run on GitHub on every push (the **Actions** tab). A green tick means they passed and the dashboard builds.

What is covered: `tests/analyzer.test.js` (report, score, evidence, cookie guesses), `tests/rules.test.js` (domains, trackers, cookie names), `tests/data.test.js` (data files and script load order), `tests/require.test.js`, `tests/rateLimit.test.js`, `tests/consent-record.test.js` and `tests/auth-delete.test.js`, `tests/request-channels.test.js` (finding request forms) and `tests/browser-channels.test.js` (browser and server copies agree).

What is not covered: the popup screens, the dashboard pages, real network requests and the contact finder. Test those by hand with the parts below.

## A note on emails

Filing a grievance can send a **real email** to the website you name. For testing:

- Leave `EMAIL_USER=` and `EMAIL_PASS=` empty in `backend/.env`. Nothing is sent. The grievance is still saved.
- Or only use a domain you own.

## Part 1: Start everything

1. Backend: follow [backend setup](backend/setup.md), then run `npm run dev` in `backend/`.
   - Expect: `Backend running on http://localhost:5000`.
   - Quick check in another terminal: `curl http://localhost:5000/api/reports` should print `{"message":"No token"}`.
2. Dashboard: in a second terminal, `npm install` then `npm run dev` in `dashboard/`.
   - Expect: `Local: http://localhost:5173/`.
3. Extension: load it as in [extension install](extension/install.md). Expect no red **Errors** button on its card.

## Part 2: Test the privacy report (no account needed)

### A. A busy website

1. Open a busy site with trackers (a news or shopping site).
2. **Reload it** (F5), wait about 5 seconds, and **do not click the cookie banner**.
3. Click the extension icon.
4. Expect:
   - the red number on the icon is above 0,
   - a grade (probably D or E) and a headline like "N outside service(s) receive data from this page...",
   - coloured data labels, a "Who receives it" table with rows saying **No choice made yet**,
   - a red **Consent before tracking** check.

### B. Consent timing

1. On the same site, click **Accept** on its cookie banner.
2. Open the popup and click **Rescan**.
3. Expect: the services that started earlier are still marked as before your choice (they fired before you clicked). The check text mentions what you chose.

### C. A clean site

1. Open `https://example.com`, reload, open the popup.
2. Expect: grade **A** and "No outside services were contacted by this page."

### D. A form site

1. Open a sign-up page (do not type anything real).
2. Reload and open the popup.
3. Expect: labels such as Email address, Phone number or Date of birth under "Data this page takes", with "A ... field on this page" shown when you hover.

### E. The "reload" warning

1. Open a site, then reload the extension on `chrome://extensions` **without** reloading the site.
2. Open the popup. Expect: a yellow note asking you to reload the page.

## Part 3: Cookies tab

1. Open the popup, then **Cookies**. Expect a table with a Purpose column.
2. **Delete all filtered** must be greyed out while the search box is empty.
3. Type `_ga` in the search. The button becomes active. Use a single row's **Delete** to remove one cookie (do not use Delete all filtered unless you want to be logged out of those sites).
4. If you do click Delete all filtered, expect a confirmation with the number of cookies.

## Part 4: Account, dashboard and saving

### A. Register and login on the dashboard

1. Open http://localhost:5173.
2. Click **Register**, enter name `Test`, email `test@example.com`, password `test1234`.
3. Expect: you land on **My Synced Cookies**, empty table. The top bar says `User — Test`.
4. Click **Logout**. Expect: back on the login page.
5. Log in again with the same details. Expect: you get in.
6. Try a wrong password. Expect: red text `Invalid credentials`.
7. Try to register the same email again. Expect: red text `User already exists`.
8. Try to register a new email with password `abc`. Expect: `Password must be at least 8 characters`.

### B. Log in on the extension and save

1. Popup, **Account** tab, log in with `test@example.com` / `test1234`. Expect: "Logged in."
2. Go to **Privacy report** and click **Save to dashboard**. Expect: "Saved."
3. On the dashboard, open **Reports** and reload. Expect: a card for that website. Click it to open the details.
4. If you click **Save to dashboard** while logged out, expect to be moved to the Account tab with a message.

### C. Sync cookie names

1. Account tab, **Sync cookie list (names only)**. Expect: "N cookies synced (names only, no values)".
2. Dashboard home, reload. Expect: cookies with a Purpose column and **no Value column**.

### D. Grievance contact and grievance

1. In the report, click **Find grievance contact**. Expect "Searching..." for up to 40 seconds, then a list of emails and/or request forms (with an **Open form** button), or "No grievance email or request form found automatically". With `DPDP_DEBUG=1` the backend terminal shows the crawl.
2. Click it twice quickly. Expect the second to fail with a "Please wait a few seconds" message.
3. Click **File a grievance**. Expect: the dashboard opens `/consent?domain=...` with the domain already filled in.
4. Fill subject `Test` and description `This is a test`, click **Submit & Notify Website**.
5. Expect: a green message, and the grievance under **Your Grievances** with status `NOTIFIED`. In the backend terminal expect `Email sending failed (non-blocking)` if you left the email settings empty. That is fine.

### E. Admin

1. Register a second user, for example `boss@example.com`.
2. In `backend/` run `node scripts/makeAdmin.js boss@example.com`. Expect `boss@example.com is now an admin`.
3. Log in as that user on the dashboard. Expect `Admin` in the top bar and an **Admin Grievances** link.
4. Open it. Expect: the grievance from step D.
5. Click **Reply**, type `We fixed it`, **Save Reply**. Click **Update Status**, choose `Resolved`, **Save Status**. Expect: the reply and the status both stay.
6. Log in as `test@example.com`, open **Consent**. Expect `RESOLVED` with **Reply from Website**.
7. As `test@example.com`, type http://localhost:5173/admin/grievances. Expect an empty table.
8. Register `admin@cmp.com`. Expect: a normal `User` (the old automatic admin shortcut is gone).

## Part 5: Test the backend directly (no screens)

Use this to check the API alone. You need a terminal.

### macOS, Linux, Git Bash

Register and note the token:

```
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Api","email":"api@example.com","password":"pass1234"}'
```

Copy the `token` value. Then:

```
TOKEN="paste-token-here"

curl -X POST http://localhost:5000/api/cookies/sync \
  -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" \
  -d '{"cookies":[{"domain":".test.com","name":"abc","value":"SECRET","userId":"x","purpose":"analytics","expirationDate":"Session","secure":true,"httpOnly":false,"sameSite":"lax"}]}'

curl http://localhost:5000/api/cookies -H "Authorization: Bearer $TOKEN"

curl -X POST http://localhost:5000/api/reports \
  -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" \
  -d '{"domain":"test.com","url":"https://test.com/a?b=1","score":40,"grade":"D"}'

curl http://localhost:5000/api/reports -H "Authorization: Bearer $TOKEN"
```

### Windows PowerShell

Register:

```powershell
$r = Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/auth/register `
  -ContentType "application/json" `
  -Body '{"name":"Api","email":"api@example.com","password":"pass1234"}'
$token = $r.token
```

Sync, save a report and read:

```powershell
$h = @{ Authorization = "Bearer $token" }

Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/cookies/sync -Headers $h `
  -ContentType "application/json" `
  -Body '{"cookies":[{"domain":".test.com","name":"abc","value":"SECRET","purpose":"analytics","expirationDate":"Session","secure":true,"httpOnly":false,"sameSite":"lax"}]}'

Invoke-RestMethod -Uri http://localhost:5000/api/cookies -Headers $h

Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/reports -Headers $h `
  -ContentType "application/json" `
  -Body '{"domain":"test.com","url":"https://test.com/a?b=1","score":40,"grade":"D"}'

Invoke-RestMethod -Uri http://localhost:5000/api/reports -Headers $h
```

Tip: in PowerShell, plain `curl` is a different command. Use `Invoke-RestMethod` as above, or type `curl.exe`.

### What to expect

| Call | Expect |
|---|---|
| Register | `success: true` and a `token`. |
| Register again with the same email | `User already exists`. |
| Register with a 3-letter password | `Password must be at least 8 characters`. |
| Sync | `1 cookies synced (names only, no values)`. |
| Get cookies | The one cookie, with `purpose`, and **no `value`** even though you sent one. |
| Save report | `201` with an `id`. |
| Get reports | The report; `url` is only `https://test.com`. |
| Report with `"domain":"bad domain"` | `A valid domain is required`. |
| Any call without the token | `No token`. |
| Any call with a made-up token | `Invalid token`. |
| `GET /api/consent/admin/grievances` as a normal user | `Access denied. Admin only.` |
| `PUT /api/consent/grievance/<id>` as a normal user | `Access denied. Admin only.` |
| `GET /api/reports/contact/localhost` | `Invalid domain`. |

All URLs are listed in [api.md](backend/api.md).

## Part 6: Check the database

Open Atlas **Browse Collections** or MongoDB Compass. You should see `users`, `cookies`, `grievances` and `sitereports` after the steps above. The user's `password` field is a long scrambled text starting with `$2`, never your real password. The `cookies` rows have no `value`.

## Part 7: Reliability and privacy features

### A. Server asleep
1. On Render, wait 15 minutes without visiting. Open the dashboard. A yellow bar says the server is waking up. It goes away within about a minute.
2. Open the extension popup. The same wait shows a yellow bar there. The report still works.

### B. Friendly errors
1. Stop the backend (or use a wrong `VITE_API_URL`) and try to log in. You see "Cannot reach the server..." in red, not silence.
2. Log in with a wrong password 11 times in 15 minutes. The 11th says to wait 15 minutes.
3. Log in, then change `JWT_SECRET` and restart the backend. The next click sends you to `/login` with "Your login ended."

### C. Health check
Open `<backend>/health`. You should see `{"ok":true,"db":true,...}`.

### D. Complaint limit
File 6 grievances in a day. The 6th says "You can file 5 grievances per day".

### E. Save sends only the origin
Save a report from a page whose address has `?something=1`. In the dashboard database (Atlas, `sitereports`), the `url` is only `https://site.com`.

### F. Delete my account
1. Register a test account, sync cookies, save a report, file a grievance.
2. Dashboard, **Account**, type the wrong password: "That password is not correct."
3. Type the right password, tick the box, press delete. You land on `/login`.
4. In Atlas, the user and their cookies, reports and grievances are gone. Logging in again fails.
5. Repeat from the extension's Account tab (**Delete my account**).

### G. Cookie choices (consent) reach the dashboard
1. Reload the extension (`chrome://extensions`). Log in on its Account tab and tick **Record my cookie choices**.
2. Open a website that shows a cookie banner (for example a news or company site) in a fresh tab. Click **Accept** or **Reject**.
3. Open the popup. The report says "Your cookie choice on this site: accept (recorded on your dashboard)".
4. Dashboard, **Consent** page: a card for that website appears, with the time. Atlas, collection `consents`: one document with `domain` and `action`.
5. Click **Withdraw consent**: the card flips to "Not granted / withdrawn" and a message explains what to do next.
6. Untick the box, click a banner on another site: nothing is recorded, but the popup shows **Record my cookie choice**. Press it and the site appears.
7. No banner seen on a site (banner in an iframe)? Nothing is recorded. That is listed in known limits.

### H. Observation wording
Open any report. Labels read OK / Check / Concern. A cookie marked "(guess)" is mentioned as "Possible" and does not count toward the score.

## Reset between tests

Empty the collections (see [database](backend/database.md#starting-fresh)) or delete the `cmap` database in Atlas or Compass. Then click Logout on the dashboard and in the extension, and register again. Remember to make your admin again with `makeAdmin.js`.

