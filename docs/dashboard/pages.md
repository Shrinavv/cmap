# Dashboard: Pages

| Address | Page | Needs login? |
|---|---|---|
| `/login` | Login | No |
| `/register` | Register | No |
| `/` | My Synced Cookies | Yes |
| `/reports` | Website Privacy Reports | Yes |
| `/consent` | Consent and Grievances | Yes |
| `/admin/grievances` | Admin: Manage All Grievances | Yes (data is admin only) |

If you open a "Yes" page without being logged in, you are sent to `/login`.

## Navbar (top bar)

Shown on every page except login and register.

- **Dashboard** link goes to `/`.
- **Reports** link goes to `/reports`.
- **Consent** link goes to `/consent`.
- **Account** link goes to `/account`.
- **Admin Grievances** link goes to `/admin/grievances`. Only shown if your role is `admin`.
- On the right: your role and name (or email if no name), and a red **Logout** button.

## Login (`/login`)

Email and password, then **Login**. A wrong login shows the server's message in red (for example "Invalid credentials"). While it waits it says the server may take up to a minute to wake up. After too many tries it says to wait 15 minutes. If your old login ended you will see "Your login ended. Please log in again." There is a link to Register.

## Register (`/register`)

Name (optional), email, password (8 or more characters), then **Register**. You are logged in straight away. A short password shows "Password must be at least 8 characters". There is a link to Login.

## My Synced Cookies (`/`)

Loads your cookies from the backend (`GET /cookies`) and shows a table.

| Column | What it shows |
|---|---|
| Domain | The website the cookie belongs to. |
| Name | The cookie name. |
| Purpose | What the extension classified it as (Analytics, Advertising, Essential, ...), and the company if it was recognised. Tracking-type purposes (analytics, social, advertising, session recording) are shown in red. "Not classified" means the row has no purpose. |
| Expiration | The date the cookie ends, or `Session`. |
| Secure | Yes or No. |

There is **no Value column**. Cookie values are never sent to the server.

The page does **not** refresh by itself. After a new sync in the extension, reload the page.

## Website Privacy Reports (`/reports`)

Status words are **OK / Check / Concern**: observations from one visit, not legal findings. See [methodology](../methodology.md).

Lists the reports you saved from the extension (**Save to dashboard**), newest first, latest 100.

Each card shows a coloured grade (A green to E red), the score, the website, the date, how many third parties, how many were tracking-type, and how many checks failed. **Click a card** to open it:

- **Data this site takes:** the list of data labels.
- **DPDP checks:** each check with ✅ ⚠️ ❌ ℹ️ ➖ and its law reference.
- **Third parties:** a table with the service, purpose, number of calls, and whether it was contacted before the user's cookie choice (red rows).

If there are none, the page tells you how to save one. Scores are indicative, see [DPDP checks](../extension/dpdp-checks.md).

## Consent and Grievances (`/consent`)

Three blocks.

### 1. Your cookie choices

One box per website where you clicked Accept or Reject on a cookie banner, filled in by the extension. Each box shows the website, Granted or Not granted, what you clicked and when.

- **Withdraw consent** (on granted ones): marks **your record** as withdrawn. It cannot cancel the website's own consent, so the page tells you what to do next: use the site's "cookie settings" link, delete its cookies in the extension, and file a grievance if it keeps tracking you.
- **File a grievance about this site:** fills in the grievance form below and scrolls to it.

It stays empty until the extension sends something. Turn on **Record my cookie choices** in the extension's Account tab, or press **Record my cookie choice** in a report. This is your own record, not a legal register held by the website. Old records from before this feature show as "(old record)".

### 2. File a Grievance

Form with:

- **Domain**, like `google.com` (required). If you came from the extension's **File a grievance** button, it is already filled in (the address carries `?domain=...`).
- **Subject** (required)
- **Description** (required)

Click **Submit & Notify Website**. The grievance is saved. The backend then tries in the background to find the website's privacy officer and email them. See [grievance email](../backend/grievance-email.md). The page shows a green message when the save worked, even if the email later fails.

Be careful: this can send a real email. See the test warning in [testing](../testing.md#a-note-on-emails).

### 3. Your Grievances

Your complaints, newest first. Each shows subject, domain, description, status (green RESOLVED, red REJECTED, orange NOTIFIED) and, if an admin wrote one, the **Reply from Website**.

This list does not auto-refresh when an admin changes something. Reload the page.

## Admin Grievances

Address: `/admin/grievances`. Link is visible only to admins.

**How to become admin:** register normally, then in `backend/` run `node scripts/makeAdmin.js your@email`, and log out and in again. There is no automatic admin email any more.

Table of every grievance from every user: user, domain, subject, description, status, admin reply.

Buttons on each row:

- **Reply:** opens a box. Type the website's reply and click **Save Reply**. The status is not changed.
- **Update Status:** opens a dropdown (Notified, Resolved, Rejected). Click **Save Status**. The reply is not changed.

If a non-admin opens this address by typing it in, the table stays empty (the backend answers 403). The page itself does not show an error message.

## Account (`/account`)

Shows your email and a **Delete my account** box. Type your password, tick "I understand this cannot be undone" and press the red button. Your login, synced cookies, saved reports, consents and grievances are deleted and you are sent to the login page. A complaint email that was already sent cannot be taken back.

## Server status bar

A yellow bar at the very top appears if the server does not answer within 3 seconds. The free server sleeps when nobody uses it. Opening any page wakes it, and the bar keeps trying for about a minute, then goes away by itself. A red bar means the server could not be reached at all.

## Error messages

Every page shows a plain sentence when something fails (server asleep, no internet, too many tries) instead of nothing.

## Login state and the 7 day limit

The token lasts 7 days. After that, the next request logs you out and sends you to `/login` with a message. Log in again.

Next: the [extension docs](../extension/overview.md).

