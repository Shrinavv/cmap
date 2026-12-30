# CMAP Privacy Note

CMAP is a student project, run by one person. This page says what it collects. It is not a legal contract.

## The privacy report works on your computer

When you open a website and click the extension, the report is built **inside your browser**. You do not need an account for this, and nothing is sent anywhere.

When you press **Find grievance contact**, the popup may also fetch the privacy page(s) of the website you are on (same website only, at most 3, using your normal browser session) to look for a privacy request form. What it reads stays in your browser. Only the website name is sent to our server for the search. Nothing is submitted to any form.

Data only leaves your browser when you press a button that says so: **Save to dashboard**, **Sync cookie names**, **Find grievance contact**, **Record my cookie choice**, or when you log in. The one exception is **Record my cookie choices** in the Account tab: if you turn it on, your choice on each cookie banner is sent automatically. It is off until you turn it on.

## What is sent and stored on the server

| When | What is stored |
|---|---|
| You register | Your name (optional), your email, and your password as a scrambled hash. The real password is never stored. |
| You press Sync cookie names | For each cookie: website, cookie name, what it is for, which company, when it expires, and the Secure, HttpOnly and SameSite flags. |
| You press Save to dashboard | The website name and its **origin only** (for example `https://example.com`, never the full page address, so nothing after a `?` is kept), the score and grade, the kinds of data the page collects, the third parties it contacted (name, company, purpose, number of requests, whether consent was expected), the result of each check, cookie counts, whether a cookie banner was seen and what button was used. |
| You click Accept or Reject on a cookie banner, **and** you turned on "Record my cookie choices" (or pressed "Record my cookie choice") | The website name (for example `example.com`), what you chose (accept or reject), when, and a short history of changes. Nothing else. Off by default. |
| You file a grievance | The website, your subject and your description. Each person can file 5 per day. |

## What is never stored

- **Cookie values.** Values can be login tokens, so they are not sent.
- **What you type** into forms or search boxes.
- **The text of pages** you visit.
- Pages you did not save a report for.

## Page addresses

Only the website's origin is saved (for example `https://example.com`). The extension cuts the address down before sending, and the server cuts it again, so paths and anything after a `?` are never stored. The website name still shows **which sites you chose to save a report for**, so only save reports you are happy to store.

## Complaint emails

If the person running the server has turned email on, filing a grievance sends an email to the website's privacy contact. It includes your subject and description. In the friends' test, email is turned off and no complaint is sent.

## Who can see the data

The person who runs the server and its database. Nobody else, and nothing is sold or used for ads. The data sits in a MongoDB Atlas database and is served by a Render server, both on free plans.

## Why the extension asks for broad permissions

The extension needs access to all websites so it can watch requests, cookies and cookie banners on any page you open. It only works on your own browsing, on your own computer, until you press a save or sync button.

## Deleting your data

You can delete everything yourself:

- **Dashboard:** open **Account**, type your password, tick the box, press **Delete my account and data**.
- **Extension:** Account tab, **Delete my account**, type your password.

This removes your login, synced cookie list, saved reports, consents and grievances from the server. It cannot be undone. Two things it cannot do: take back a complaint email that was already sent to a website, and remove copies in database backups the host may keep for a short time.

Logging out only removes your login from your browser; it does not delete data on the server.

## Limits that protect you and others

Login, sign-up, account deletion and complaints are limited per address or person, so the tool cannot be used to guess passwords or spam websites. Email addresses are not verified yet, so use an address you own.

## Changes

If this note changes, the date below changes too.

Last updated: December 2026 (account deletion, origin-only saving, limits)

