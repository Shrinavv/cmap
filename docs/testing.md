# Testing the whole project

This page walks you through testing CMAP from nothing. It works on Windows, macOS and Linux. The project has no automatic tests, so this is all by hand.

## A note on emails

Filing a grievance can send a **real email** to the website you name. For testing:

- Leave `EMAIL_USER=` and `EMAIL_PASS=` empty in `backend/.env`. Nothing is sent. The grievance is still saved.
- Or only use a domain you own.

## Part 1: Start everything

1. Backend: follow [backend setup](backend/setup.md), then run `npm run dev` in `backend/`.
   - Expect: `Backend running on http://localhost:5000`.
2. Dashboard: in a second terminal, `npm install` then `npm run dev` in `dashboard/`.
   - Expect: `Local: http://localhost:5173/`.
3. Extension: load it as in [extension install](extension/install.md).

## Part 2: Test with the screens

### A. Register and login on the dashboard

1. Open http://localhost:5173.
2. Click **Register**, enter name `Test`, email `test@example.com`, password `test1234`.
3. Expect: you land on **My Synced Cookies**, empty table. The top bar says `User — Test`.
4. Click **Logout**. Expect: back on the login page.
5. Log in again with the same details. Expect: you get in.
6. Try a wrong password. Expect: red text `Invalid credentials`.
7. Try to register the same email again. Expect: red text `User already exists`.

### B. Sync cookies from the extension

1. Visit a few websites first so the browser has cookies.
2. Open the extension popup. Log in with `test@example.com` / `test1234`.
3. Expect: a table of cookies.
4. Type `google` in the search box. Expect: only matching rows stay.
5. Clear the search box. Click **Sync to Dashboard**.
6. Expect: a popup message `Cookies synced to your dashboard!`.
7. Go to the dashboard, log in as the same user, reload the page.
8. Expect: the same cookies in the table. Hover over a name to see the tooltip.

### C. Delete cookies

Careful, this really deletes cookies.

1. Make a throwaway cookie: visit any small site you do not mind being logged out of.
2. In the popup, search for that site's name.
3. Click **Delete** on one row. Expect: the row disappears.
4. Click **Delete All Filtered** with the search still filled. Expect: all visible rows disappear.
5. Reopen the popup. Expect: those cookies are gone.
6. Do **not** click **Delete All Filtered** with an empty search box unless you want to log out of everything.

### D. Grievance

1. On the dashboard, open **Consent**.
2. Fill: domain `example.com`, subject `Test`, description `This is a test`.
3. Click **Submit & Notify Website**.
4. Expect: a green message, the form clears, and the grievance appears under **Your Grievances** with status `NOTIFIED`.
5. Look at the backend terminal. With `DPDP_DEBUG=1` you see the crawler lines. With empty email settings you see `Email sending failed (non-blocking)`. Both are expected.
6. Try an empty domain or `localhost` (no dot). Expect: the form will not send, or red text `Failed to file grievance`.

### E. Admin

1. Log out. Register a new account with the email `admin@cmp.com` and any password.
2. Expect: the top bar shows `Admin` and an **Admin Grievances** link.
3. Open it. Expect: the table lists the grievance from step D with the user `Test`.
4. Click **Reply**, type `We fixed it`, click **Save Reply**. Expect: green message and the reply in the table.
5. Click **Update Status**, choose `Resolved`, click **Save Status**. Expect: status shows `RESOLVED` and the reply is still there.
6. Log in as `test@example.com`, open **Consent**. Expect: the grievance shows `RESOLVED` (green) with **Reply from Website**.
7. As `test@example.com`, open http://localhost:5173/admin/grievances by typing it. Expect: an empty table (the server says 403).

## Part 3: Test the backend directly (no screens)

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
  -d '{"cookies":[{"domain":".test.com","name":"abc","value":"123","expirationDate":"Session","secure":true,"httpOnly":false,"sameSite":"lax"}]}'

curl http://localhost:5000/api/cookies -H "Authorization: Bearer $TOKEN"
```

### Windows PowerShell

Register:

```powershell
$r = Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/auth/register `
  -ContentType "application/json" `
  -Body '{"name":"Api","email":"api@example.com","password":"pass1234"}'
$token = $r.token
```

Sync and read:

```powershell
$h = @{ Authorization = "Bearer $token" }

Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/cookies/sync -Headers $h `
  -ContentType "application/json" `
  -Body '{"cookies":[{"domain":".test.com","name":"abc","value":"123","expirationDate":"Session","secure":true,"httpOnly":false,"sameSite":"lax"}]}'

Invoke-RestMethod -Uri http://localhost:5000/api/cookies -Headers $h
```

Tip: in PowerShell, plain `curl` is a different command. Use `Invoke-RestMethod` as above, or type `curl.exe`.

### What to expect

| Call | Expect |
|---|---|
| Register | `success: true` and a `token`. |
| Register again with the same email | `User already exists`. |
| Sync | `1 cookies synced`. |
| Get cookies | The one cookie you sent. |
| Get cookies without the token | `No token`. |
| Get cookies with a made-up token | `Invalid token`. |
| Admin list as a normal user (`GET /api/consent/admin/grievances`) | `Access denied. Admin only.` |

All URLs are listed in [api.md](backend/api.md).

## Part 4: Check the database

Open Atlas **Browse Collections** or MongoDB Compass. You should see `users`, `cookies` and `grievances` after the steps above. The user's `password` field is a long scrambled text starting with `$2`, never your real password.

## Reset between tests

Delete the `cmap` database in Atlas or Compass. Then clear the browser data of the dashboard (or click Logout) and click Logout in the extension.
