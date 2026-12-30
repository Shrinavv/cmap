# Extension: Usage

Click the extension icon to open the popup. It has three tabs: **Privacy report**, **Cookies** and **Account**. The top line shows the website you are looking at.

> **For a complete report:** reload the website, wait about 5 seconds, then open the popup. If you want to test "before consent", do this **before** you click the website's cookie banner.

## Red number on the icon

How many tracking-type outside services the current page has contacted (analytics, advertising, session recording, social media). No number means none were seen.

## Privacy report tab

Works without logging in. From top to bottom:

### Grade and headline

A letter from A (best) to E and a score out of 100, with a one-line summary such as "6 outside service(s) receive data from this page; 4 are tracking-type, and 3 started before you made a choice." How the score is worked out is in [DPDP checks](dpdp-checks.md#score-and-grade).

Yellow notes below it are warnings. The most common one is "the extension started watching after this page began loading. Reload the page for a complete picture."

### Data this page takes

Coloured labels for each kind of data: email, phone, device details, browsing behaviour, location and so on. Red is the highest risk, then amber, blue and green. **Hover a label** to see where it comes from (a form field, a named company, a cookie).

### Who receives it

A table of the outside services the page contacted: the company and host, the purpose, how many calls, and **when**:

| When | Meaning |
|---|---|
| No choice made yet | A tracking service was contacted and you have not clicked Accept or Reject. |
| Before your choice | It was contacted before you clicked. |
| After you rejected | It kept going after you rejected. |
| After your choice | It only started after you chose. |
| - | Not a consent-type service (for example a payment or font service). |

Rows with a red background started before you made a choice.

### What we observed, against DPDP duties

A list of observations marked **OK**, **Check** or **Concern** (plus Info and N/A). These are observations from this one visit, not legal findings. The evidence (seconds after page start, request counts) is under **Details**. How it is made: [methodology](../methodology.md). Each shows the law reference. Click **Details** to see the exact items (which services, which links). All checks are explained in [DPDP checks](dpdp-checks.md).

### Cookies

How many cookies belong to this site and its outside services, how many look like tracking cookies, and how many were set before your choice. Click **Show cookie list** for the table: name, purpose ("(guess)" means it was guessed from the name), whether it belongs to the site or a third party, and how long it lasts. Hover a row for a plain description.

### Buttons

**Record my cookie choice** shows after you clicked Accept or Reject on a banner and it is not on the dashboard yet. The report also says "Your cookie choice on this site: ...".

| Button | What it does |
|---|---|
| **Rescan** | Reads the page again and rebuilds the report. Use it after you click a banner. |
| **Save to dashboard** | Saves a summary of this report to your account. Needs login. If you are not logged in it takes you to the Account tab. |
| **Find grievance contact** | Asks the backend to search the site for a DPO or grievance email, and for a web form where you can submit a privacy request (shown with an **Open form** button). If the server finds no form (many big sites block the server with a 403), the popup reads the site's privacy page itself, with your own browser, and looks again ("read by your browser"). Always check the web address before typing personal details. Can take up to 40 seconds. Needs login and the backend. |
| **File a grievance** | Opens the dashboard's Consent page with this website's domain already filled in. |
| **Export JSON** | Downloads the full report as a file. Nothing is sent anywhere. |

## Cookies tab

The original cookie manager. One row for each cookie in the whole browser.

| Column | Meaning |
|---|---|
| Domain | The website. |
| Name | Cookie name. |
| Purpose | What the extension thinks it is for. "(guess)" means guessed from the name. Hover for a description. |
| Expires | When it ends, or `Session` (it ends when the browser closes). |
| Action | A **Delete** button. |

- **Search box:** type part of a domain or cookie name. Rows that do not match are hidden.
- **Delete (on a row):** deletes that one cookie from the browser.
- **Delete all filtered:** deletes every visible row. It is **greyed out until you type something in the search box**, and it asks you to confirm with the number of cookies. Deleting cookies logs you out of those sites.

## Account tab

- **Not logged in:** type an email and a password of 8 or more characters, then **Login** or **Register** (a new account named `User`).
- **Logged in:** shows your email, with **Sync cookie list (names only)** and **Logout**.
  - **Record my cookie choices** (tick box, off by default): when you click Accept or Reject on a cookie banner, the website name and your choice are sent to your dashboard's Consent page. Only those two things.
  - **Delete my account** (a fold-out under the buttons) asks for your password and deletes your account and all data on the server.
  - Sync sends each cookie's domain, name, purpose label, company, expiry, and flags. **Never the value.** It replaces what you synced before.
- **Server addresses:** change the backend and dashboard addresses without editing code. See [install](install.md#changing-the-backend-and-dashboard-addresses).

If your login has expired (7 days), the next backend action says "Your login ended. Please log in again (Account tab)." and logs you out cleanly.

**Server waking up:** when you open the popup it quietly knocks on the server so a sleeping free server starts early. If the server is slow, a yellow bar says so. Reports still work without the server. Requests give up after 25 seconds (70 for the contact search) with a message.

**Save to dashboard** sends only the website's name (`https://example.com`), never the full page address, because addresses can carry private details.

## What it does not do

- It does not update while the popup is open. Click **Rescan** or reopen it.
- Deleting a cookie only affects the browser. The dashboard keeps the old synced list until you sync again.
- It cannot see anything on pages like `chrome://` settings, the Chrome Web Store, or the new-tab page.
- It does not read what you type into forms.

Next: [Testing](../testing.md)

