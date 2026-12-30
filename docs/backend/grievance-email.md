# Backend: Grievance email

The same crawler is used in two places:

1. **When a user files a grievance** (`POST /consent/grievance`): it finds the email addresses and the backend sends the complaint.
2. **When the extension asks "Find grievance contact"** (`GET /reports/contact/:domain`): it only **finds** addresses and shows them. Nothing is emailed.

All of the crawler code is in `backend/controllers/consentController.js` (the function `findDpdpContacts`, also used by `reportController.js`).

When a user files a grievance, the backend does two things:

1. **Saves it** in the database. This always happens first.
2. **Tries to email the website.** This happens in the background after the answer is already sent. If it fails, the grievance stays saved. Nothing is shown to the user. The only trace is a line in the backend terminal.

## Step 1: find who to email

The backend reads the website like a visitor and looks for a privacy officer email.

1. **Open the home page.** It tries `https://domain`, then `https://www.domain`, then `http://domain`. If none opens, it gives up.
2. **Follow useful links.** It looks at links with words like *privacy*, *grievance*, *DPO*, *data protection officer*, *nodal officer*, *legal*, *contact*. Links in the footer or menu count more.
3. **Go one level deeper.** On those pages it follows links with words like *dpo*, *grievance*, *redressal*, *india*, *addendum*, *contact*, *rights*.
4. **If the home page has no such links** (for example when the footer is built by JavaScript), it tries common paths like `/privacy-policy`, `/grievance-redressal`, `/contact-us`.
5. **Read PDF privacy policies** if the optional `pdf-parse` package is installed (it is in `package.json`).
6. **Find request forms on each page** (new). Many sites have no DPO email, only a web form (for example a OneTrust or TrustArc privacy portal). The crawler looks at the links on every page it already opened. A link is kept when it points to a known privacy-portal company, or when the link, its address or the sentence around it says things like "submit a request", "web form", "privacy request", "data request". Link text such as "here" works because the surrounding sentence is also checked. Unsafe addresses (not https, IP addresses, localhost, `user:password@`) are dropped. The crawler only reads these links; it never opens or fills the form. Code: `backend/lib/requestChannels.js`.
7. **Find email addresses on each page.** It also reads emails that are hidden: `mailto:` links, Cloudflare-protected emails, and text like `name [at] site [dot] com`.
8. **Score each email.** An email gets higher marks when:
   - it sits next to words like "Data Protection Officer" or "Grievance Officer",
   - the part before `@` has words like `grievance`, `dpo`, `privacy`, `legal`, `compliance`, `data`,
   - the page mentions the DPDP Act or India contact details,
   - it belongs to the same website.
   Emails starting with `noreply` or `no-reply` are ignored.
8. **Pick up to 3 emails.** High confidence first, then medium.
9. **If nothing was found, when filing a grievance,** the backend guesses these four and sends to them:
   - `grievance@domain`
   - `dpo@domain`
   - `privacy@domain`
   - `support@domain`

   The extension's "Find grievance contact" does **not** show these guesses. It shows only addresses actually found, or "none found".

### Limits (so it cannot run forever)

| Limit | Value |
|---|---|
| Link levels deep | 2 |
| Pages per website | 15 |
| Links followed per page | 6 |
| Time for one page | 5 seconds idle, 10 seconds total |
| Time for the whole search | 40 seconds |
| Biggest page read | 5 MB |
| PDF pages read | 40 |
| Contact searches per user | 1 every 10 seconds (extension route only) |

## Safety rules in the crawler

- It will **not** visit private or internal addresses (`localhost`, `10.x.x.x`, `192.168.x.x`, `172.16-31.x.x`, `127.x.x.x`, `169.254.x.x`, and similar). This stops someone using your server to look at your internal network. For local testing only, set `DPDP_ALLOW_PRIVATE_HOSTS=1` in `.env`.
- It will not follow a web address given as a raw IP number.
- It accepts web sites with broken HTTPS certificates (the code sets `rejectUnauthorized: false`).

## Step 2: send the email

- Sent with Nodemailer through **Gmail**, using `EMAIL_USER` and `EMAIL_PASS` from `.env`.
- Sent from: `"Cookie CMP" <EMAIL_USER>`.
- Subject: `DPDP Act Grievance: <subject> [<domain>]`. Line breaks in the subject are removed and it is cut to 150 characters.
- Body: a short letter addressed to "Grievance Officer / DPO" with the domain, subject, description and the grievance ID. It asks them to answer within the time set by the DPDP Act, 2023.

The domain, subject and description are **escaped** before going into the HTML email, so special characters typed by a user cannot add links or markup to a message sent from your account.

## What the replies do

The backend does **not** read replies. A reply is typed in by an admin on the dashboard (`/admin/grievances`) and shown to the user on the Consent page.

## Watching it work

Set `DPDP_DEBUG=1` in `.env`. The terminal then shows lines like:

```
[DPDP finder] GET https://example.com -> 200
[DPDP finder] depth 1 following https://example.com/privacy
[DPDP finder] example.com: 2 candidate(s) [{"email":"dpo@example.com", ...}]
Grievance email sent for domain: example.com (to: dpo@example.com)
```

Other lines you may see:

| Line | Meaning |
|---|---|
| `homepage could not be fetched` | The site did not open. When filing a grievance, guessed emails are used. |
| `skipped: not a crawlable domain name` | The domain text is not a valid website name. |
| `Email sending failed (non-blocking)` | Gmail refused or `EMAIL_USER`/`EMAIL_PASS` are empty or wrong. The grievance is still saved. |
| `blocked non-public address` (with `DPDP_DEBUG=1`) | The site points to a private address. |

## Test safely

Emails go to **real** addresses. Before testing:

- Leave `EMAIL_USER` and `EMAIL_PASS` empty to send nothing, **or**
- Use a domain you own and a mailbox you can read there (for example `dpo@yourdomain.com`).

Do not use a random company name. A made-up domain still gets the four guessed addresses, and if that domain is real, strangers get your email.
