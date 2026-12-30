# Backend: API

Base address when running locally: `http://localhost:5000/api`

All requests and answers use JSON. Send the header `Content-Type: application/json` when you send a body. Bodies can be up to 2 MB.

**Login needed** means you must also send:

```
Authorization: Bearer <your token>
```

You get the token from register or login.

## Quick table

| Method | URL | Login needed? | Who | What it does |
|---|---|---|---|---|
| POST | `/auth/register` | No | anyone | Make an account |
| POST | `/auth/login` | No | anyone | Log in |
| POST | `/auth/delete-account` | Yes | user | Delete my account and all my data |
| GET | `/health` (also `/api/health`) | No | anyone | Is the server awake? |
| POST | `/cookies/sync` | Yes | user | Replace my saved cookie list with this list |
| GET | `/cookies` | Yes | user | Get my saved cookie list |
| POST | `/reports` | Yes | user | Save a website privacy report |
| GET | `/reports` | Yes | user | Get my saved reports (latest 100) |
| GET | `/reports/domain/:domain` | Yes | user | What saved reports say about one website |
| GET | `/reports/contact/:domain` | Yes | user | Search a website for a DPO / grievance email |
| POST | `/consent/record` | Yes | user | Save a consent choice |
| POST | `/consent/withdraw` | Yes | user | Mark one of my consents as withdrawn |
| GET | `/consent` | Yes | user | Get my consents |
| POST | `/consent/grievance` | Yes | user | File a complaint |
| GET | `/consent/grievances` | Yes | user | Get my complaints |
| GET | `/consent/admin/grievances` | Yes | admin only | Get everyone's complaints |
| PUT | `/consent/grievance/:id` | Yes | admin only | Change a complaint's status or reply |

## Errors you may see everywhere

| Code | Body | Meaning |
|---|---|---|
| 401 | `{"message":"No token"}` | You did not send the Authorization header. |
| 401 | `{"message":"Invalid token"}` | Token is wrong, older than 7 days, or the user no longer exists. Log in again. |
| 403 | `{"message":"Access denied. Admin only."}` | The URL is for admins only. |
| 429 | `{"message":"...","retryAfterSeconds":60}` | Too many tries. Wait that many seconds. The `Retry-After` header says the same. |
| 500 | `{"message":"..."}` | Something broke on the server. The message says what. |

---

## Auth

### POST `/auth/register`

Body:

```json
{ "name": "Asha", "email": "asha@example.com", "password": "secret123" }
```

`name` is optional. `email` and `password` are required. The password must be **at least 8 characters**. The email is stored in lower case.

Good answer (201):

```json
{
  "success": true,
  "token": "eyJhbGciOi...",
  "user": { "id": "665f...", "name": "Asha", "email": "asha@example.com", "role": "user" }
}
```

Bad answers (400):

- `{"message":"Email and password required"}`
- `{"message":"Password must be at least 8 characters"}`
- `{"message":"User already exists"}`

Everyone who registers gets the role `user`. To make an admin, use `node scripts/makeAdmin.js email` (see [setup](setup.md#7-make-an-admin-optional)).

### POST `/auth/login`

Body:

```json
{ "email": "asha@example.com", "password": "secret123" }
```

The email is compared in lower case. Good answer (200): same shape as register.

Bad answer (400): `{"message":"Invalid credentials"}` (same message for wrong email and wrong password).

Limit: 10 tries per 15 minutes per IP address, then 429. Register is limited to 5 per hour per IP address.

### POST `/auth/delete-account`

Login needed. Body:

```json
{ "password": "secret123" }
```

Deletes the user, their synced cookies, saved reports, consents and grievances. Good answer (200):

```json
{
  "success": true,
  "message": "Your account and all data linked to it were deleted.",
  "deleted": { "cookies": 120, "reports": 4, "consents": 0, "grievances": 1 }
}
```

Bad answers: 400 `Please type your password to confirm.`, 401 `That password is not correct.`, 429 (5 tries per 15 minutes). A complaint email that was already sent cannot be taken back.

### GET `/health`

No login. Also available as `/api/health`. Used by the dashboard and the extension to wake and check the server.

```json
{ "ok": true, "db": true, "time": "2026-12-04T10:00:00.000Z" }
```

`db` is `false` when the server runs but is not connected to MongoDB.

---

## Cookies

The server stores cookie **names and labels only**. Values are never accepted or stored.

### POST `/cookies/sync`

Replaces **all** of your saved cookies with the list you send. The old ones are deleted first.

Body:

```json
{
  "cookies": [
    {
      "domain": ".google.com",
      "name": "NID",
      "purpose": "advertising",
      "company": "Google",
      "expirationDate": "2026-12-05T10:00:00.000Z",
      "secure": true,
      "httpOnly": true,
      "sameSite": "no_restriction"
    }
  ]
}
```

- Only the fields shown above are kept. Any other field (including `value` and `userId`) is ignored.
- At most 5000 cookies are kept. Text fields are cut to a safe length.
- `purpose` is one of: `essential`, `security`, `payment`, `preferences`, `consent_record`, `support_chat`, `error_monitoring`, `tag_manager`, `fonts_cdn`, `analytics`, `social`, `advertising`, `session_recording`, `unknown`.

Answer (200): `{"success":true,"message":"1 cookies synced (names only, no values)"}`

If `cookies` is not a list: 400 `{"message":"cookies must be an array"}`.

### GET `/cookies`

Answer (200):

```json
{
  "success": true,
  "cookies": [
    {
      "_id": "6660...",
      "userId": "665f...",
      "domain": ".google.com",
      "name": "NID",
      "purpose": "advertising",
      "company": "Google",
      "expirationDate": "2026-12-05T10:00:00.000Z",
      "secure": true,
      "httpOnly": true,
      "sameSite": "no_restriction",
      "syncedAt": "2026-11-21T16:00:00.000Z"
    }
  ]
}
```

Only your own cookies come back. Newest first.

---

## Reports

### POST `/reports`

Saves a summary of one privacy report. The extension sends this when you press **Save to dashboard**.

Body:

```json
{
  "domain": "example.com",
  "url": "https://www.example.com/some/page?x=1",
  "score": 33,
  "grade": "D",
  "dataCategories": ["Email address", "Device & browser details"],
  "thirdParties": [
    { "host": "www.google-analytics.com", "company": "Google", "purpose": "analytics",
      "requests": 5, "consentExpected": true, "beforeConsent": true }
  ],
  "checks": [
    { "id": "consent", "status": "fail", "title": "Consent before tracking", "section": "DPDP Act s.6 (consent)" }
  ],
  "cookieStats": { "total": 12, "tracking": 4, "beforeConsent": 3 },
  "consentAction": "",
  "bannerSeen": true
}
```

What the server does with it:

- `domain` is required and must be a valid website name. Otherwise 400 `{"message":"A valid domain is required"}`.
- Only the **origin** of `url` is kept (`https://www.example.com`), never the path or query.
- `score` is limited to 0 to 100. `grade` must be A to E. A check `status` must be one of `pass, warn, fail, info, na, unknown` (anything else becomes `unknown`). `consentAction` must be `accept`, `reject` or empty.
- Lists are capped (40 data labels, 100 third parties, 30 checks). Unknown fields are dropped.

Answer (201): `{"success":true,"id":"6663..."}`

### GET `/reports`

Your saved reports, newest first, latest 100. Answer: `{"success":true,"reports":[ ... ]}`

### GET `/reports/domain/:domain`

What the saved reports (from all users) say about one website. No personal details are returned.

Answer (200):

```json
{
  "success": true,
  "domain": "example.com",
  "reports": 4,
  "avgScore": 41,
  "topTrackers": [ { "name": "Google", "seenInReports": 4 }, { "name": "Meta", "seenInReports": 3 } ]
}
```

`avgScore` is `null` and `reports` is `0` if nobody has saved one. Invalid domain: 400 `{"message":"Invalid domain"}`.

### GET `/reports/contact/:domain`

Runs the DPO / grievance email crawler (see [grievance-email.md](grievance-email.md)) and returns the candidates. It can take **up to 40 seconds**.

Answer (200):

```json
{
  "success": true,
  "domain": "example.com",
  "contacts": [ { "email": "dpo@example.com", "source": "scraped:/privacy", "confidence": "high" } ],
  "channels": [ {
    "url": "https://privacyportal.onetrust.com/webform/...",
    "host": "privacyportal.onetrust.com",
    "label": "Privacy request form (OneTrust)",
    "kind": "web-form",
    "provider": "OneTrust",
    "confidence": "high",
    "source": "scraped:/privacystatement"
  } ],
  "pages": [ "https://example.com/privacystatement" ]
}
```

- `contacts` is an empty list if nothing was found (it does **not** return guessed addresses).
- `channels` (new) are places to **submit a request** when a site publishes a form instead of an email: `kind` is `web-form` or `request-page`; `provider` is the portal company (OneTrust, TrustArc, ...) or `null`; `confidence` is `high` (known portal), `medium` (the site's own request page) or `low` (unclear). At most 5. The server never opens or submits these forms; it only reports the link. Only `https` links with a normal host name are returned.
- `pages` (new) are up to 3 privacy pages of the site that were read, so a person can read them when both lists are empty.
- Older clients ignore the two new fields.

Rules:

- Invalid domain (for example `localhost`): 400.
- One search per user every 10 seconds. A faster second call gets 429 `{"message":"Please wait a few seconds before searching again."}`.

---

## Consent

### POST `/consent/record`

Saves what you chose on one website's cookie banner. The extension calls this when you click Accept or Reject (if you turned on "Record my cookie choices", or pressed "Record my cookie choice").

Body:

```json
{ "domain": "mckinsey.com", "action": "accept" }
```

- `domain`: the website name only (no `https://`, no path). Required.
- `action`: `accept` or `reject`. Required.
- `source`: optional, `extension` (default) or `manual`.

There is **one row per person per website**. Sending it again for the same website updates the row (`action`, `consentGiven`, `timestamp`) and adds to its `history` (last 20 changes). `accept` sets `consentGiven` to `true`; `reject` sets it to `false`.

Answer (200): `{"success":true,"consent":{ "domain":"mckinsey.com", "action":"accept", "consentGiven":true, ... }}`

Bad answers (400): `Please send a website name like example.com`, `action must be "accept" or "reject"`. Limit: 120 per user per hour (429 after that).

**Old way (still works):** `{ "cookieId": "6660...", "consentType": "analytics", "consentGiven": true }` saves one row per `cookieId`. Nothing in the project uses it any more.

### POST `/consent/withdraw`

Body:

```json
{ "consentId": "6661..." }
```

Sets `consentGiven` to `false`, `action` to `withdrawn`, records the time in `withdrawnAt` and adds to `history`. It only works on **your own** consents. It changes **your record only**; the website is not told.

Answer (200): `{"success":true,"message":"Consent withdrawn"}`. Someone else's or unknown id: 404 `{"message":"Consent not found"}`.

### GET `/consent`

Answer (200): `{"success":true,"consents":[ ... ]}` (your own only, newest first).

---

## Grievances

Statuses are: `notified` (default), `resolved`, `rejected`.

### POST `/consent/grievance`

Body:

```json
{
  "domain": "example.com",
  "subject": "Too many tracking cookies",
  "description": "Your site sets ad cookies before I click accept."
}
```

All three are required. The domain is cleaned: a leading dot is removed, spaces are trimmed, letters are made lowercase. The domain must contain a dot.

Answer (201):

```json
{
  "success": true,
  "grievance": { "_id": "6662...", "domain": "example.com", "status": "notified", ... },
  "message": "Grievance filed successfully for example.com. Notification attempt made to the website."
}
```

The answer comes **right away**. The email search and send happen after that, in the background. A failed email does not change this answer. See [grievance-email.md](grievance-email.md).

Limit: 5 grievances per person per 24 hours. The 6th gets 429 `You can file 5 grievances per day. Please try again tomorrow.`

Bad answers (400):

- `{"message":"Domain, subject and description are required"}`
- `{"message":"Please enter a valid domain (e.g. google.com)"}`

### GET `/consent/grievances`

Your own complaints, newest first. Answer: `{"success":true,"grievances":[ ... ]}`

### GET `/consent/admin/grievances` (admin only)

All complaints from all users, newest first. Each one includes the user's `name` and `email`. A non-admin gets 403 `{"message":"Access denied. Admin only."}`.

### PUT `/consent/grievance/:id` (admin only)

Put the grievance `_id` in place of `:id`.

Body (send one or both):

```json
{ "status": "resolved", "fiduciaryReply": "We removed the cookies." }
```

- Fields you leave out stay as they were.
- `repliedAt` is set to the current time **only when a reply is saved**, not when you only change the status.
- Answer (200): `{"success":true,"message":"Grievance updated successfully","grievance":{ ... }}`
- Unknown id: 404 `{"message":"Grievance not found"}`
- A non-admin gets 403.

---

Try these with real commands in [testing.md](../testing.md).

Next: [Database](database.md)

