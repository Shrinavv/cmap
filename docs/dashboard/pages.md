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
- **Admin Grievances** link goes to `/admin/grievances`. Only shown if your role is `admin`.
- On the right: your role and name (or email if no name), and a red **Logout** button.

## Login (`/login`)

Email and password, then **Login**. A wrong login shows the server's message in red (for example "Invalid credentials"). There is a link to Register.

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

Lists the reports you saved from the extension (**Save to dashboard**), newest first, latest 100.

Each card shows a coloured grade (A green to E red), the score, the website, the date, how many third parties, how many were tracking-type, and how many checks failed. **Click a card** to open it:

- **Data this site takes:** the list of data labels.
- **DPDP checks:** each check with ✅ ⚠️ ❌ ℹ️ ➖ and its law reference.
- **Third parties:** a table with the service, purpose, number of calls, and whether it was contacted before the user's cookie choice (red rows).

If there are none, the page tells you how to save one. Scores are indicative, see [DPDP checks](../extension/dpdp-checks.md).

## Consent and Grievances (`/consent`)

Three blocks.

### 1. Your Active Consents

Shows boxes for each consent saved for you. Each box says Granted or Withdrawn. A **Withdraw Consent** button shows on granted ones.

Right now this block is almost always empty and the Withdraw button does nothing. No screen in the project creates consents yet, and the button is not connected. See [Known limits](../known-limits.md).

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

## Login state and the 7 day limit

The token lasts 7 days. After that, pages stop loading data but the dashboard does not log you out by itself. Click **Logout** and log in again. (The extension handles this better: it logs itself out and tells you.)

Next: the [extension docs](../extension/overview.md).
