# Backend: API

Base address when running locally: `http://localhost:5000/api`

All requests and answers use JSON. Send the header `Content-Type: application/json` when you send a body.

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
| POST | `/cookies/sync` | Yes | user | Replace my saved cookies with this list |
| GET | `/cookies` | Yes | user | Get my saved cookies |
| POST | `/consent/record` | Yes | user | Save a consent choice |
| POST | `/consent/withdraw` | Yes | user | Mark a consent as withdrawn |
| GET | `/consent` | Yes | user | Get my consents |
| POST | `/consent/grievance` | Yes | user | File a complaint |
| GET | `/consent/grievances` | Yes | user | Get my complaints |
| GET | `/consent/admin/grievances` | Yes | admin only | Get everyone's complaints |
| PUT | `/consent/grievance/:id` | Yes | see note | Change a complaint's status or reply |

## Errors you may see everywhere

| Code | Body | Meaning |
|---|---|---|
| 401 | `{"message":"No token"}` | You did not send the Authorization header. |
| 401 | `{"message":"Invalid token"}` | Token is wrong or older than 7 days. Log in again. |
| 500 | `{"message":"..."}` | Something broke on the server. The message says what. |

---

## Auth

### POST `/auth/register`

Body:

```json
{ "name": "Asha", "email": "asha@example.com", "password": "secret123" }
```

`name` is optional. `email` and `password` are required.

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
- `{"message":"User already exists"}`

Special case: if the email is exactly `admin@cmp.com` (any capital letters), the new user gets role `admin`. Everyone else gets role `user`.

### POST `/auth/login`

Body:

```json
{ "email": "asha@example.com", "password": "secret123" }
```

Good answer (200): same shape as register.

Bad answer (400): `{"message":"Invalid credentials"}` (same message for wrong email and wrong password).

---

## Cookies

### POST `/cookies/sync`

Replaces **all** of your saved cookies with the list you send. The old ones are deleted first.

Body:

```json
{
  "cookies": [
    {
      "domain": ".google.com",
      "name": "NID",
      "value": "511=abc...",
      "expirationDate": "12/5/2026, 10:00:00 AM",
      "secure": true,
      "httpOnly": true,
      "sameSite": "no_restriction"
    }
  ]
}
```

Answer (200): `{"success":true,"message":"1 cookies synced"}`

If `cookies` is missing, you get a 500 error.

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
      "value": "511=abc...",
      "expirationDate": "12/5/2026, 10:00:00 AM",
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

## Consent

### POST `/consent/record`

Saves a choice. If you already have one for the same `cookieId`, it is updated instead of making a second one.

Body:

```json
{ "cookieId": "6660...", "consentType": "analytics", "consentGiven": true }
```

`consentType` should be one of `necessary`, `analytics`, `marketing`, `preferences`.

Answer (200): `{"success":true,"consent":{ ... }}`

### POST `/consent/withdraw`

Body:

```json
{ "consentId": "6661..." }
```

Sets `consentGiven` to `false` and records the time in `withdrawnAt`.

Answer (200): `{"success":true,"message":"Consent withdrawn"}`

Note: the code does not check that the consent belongs to you.

### GET `/consent`

Answer (200): `{"success":true,"consents":[ ... ]}` (your own only).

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

Bad answers (400):

- `{"message":"Domain, subject and description are required"}`
- `{"message":"Please enter a valid domain (e.g. google.com)"}`

### GET `/consent/grievances`

Your own complaints, newest first. Answer: `{"success":true,"grievances":[ ... ]}`

### GET `/consent/admin/grievances`

All complaints from all users, newest first. Each one includes the user's `name` and `email`.

If your role is not `admin`: 403 `{"message":"Access denied. Admin only."}`

### PUT `/consent/grievance/:id`

Put the grievance `_id` in place of `:id`.

Body (send one or both):

```json
{ "status": "resolved", "fiduciaryReply": "We removed the cookies." }
```

- Fields you leave out stay as they were.
- `repliedAt` is set to the current time on every update, even if you only change the status.
- Answer (200): `{"success":true,"message":"Grievance updated successfully","grievance":{ ... }}`
- Unknown id: 404 `{"message":"Grievance not found"}`

**Note:** the code only checks that you are logged in. It does **not** check that you are an admin. See [Known limits](../known-limits.md).

---

Try these with real commands in [testing.md](../testing.md).

Next: [Database](database.md)
