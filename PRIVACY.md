# CMAP Privacy Note

CMAP is a student project, run by one person. This page says what it collects. It is not a legal contract.

## The privacy report works on your computer

When you open a website and click the extension, the report is built **inside your browser**. You do not need an account for this, and nothing is sent anywhere.

Data only leaves your browser when you press a button that says so: **Save to dashboard**, **Sync cookie names**, **Find grievance contact**, or when you log in.

## What is sent and stored on the server

| When | What is stored |
|---|---|
| You register | Your name (optional), your email, and your password as a scrambled hash. The real password is never stored. |
| You press Sync cookie names | For each cookie: website, cookie name, what it is for, which company, when it expires, and the Secure, HttpOnly and SameSite flags. |
| You press Save to dashboard | The website and the page address (URL), the score and grade, the kinds of data the page collects, the third parties it contacted (name, company, purpose, number of requests, whether consent was expected), the result of each check, cookie counts, whether a cookie banner was seen and what button was used. |
| You file a grievance | The website, your subject and your description. |

## What is never stored

- **Cookie values.** Values can be login tokens, so they are not sent.
- **What you type** into forms or search boxes.
- **The text of pages** you visit.
- Pages you did not save a report for.

## Page addresses can contain private details

The page address you save may include extra text after a `?` that some websites use for personal details. Only save reports for pages you are happy to store.

## Complaint emails

If the person running the server has turned email on, filing a grievance sends an email to the website's privacy contact. It includes your subject and description. In the friends' test, email is turned off and no complaint is sent.

## Who can see the data

The person who runs the server and its database. Nobody else, and nothing is sold or used for ads. The data sits in a MongoDB Atlas database and is served by a Render server, both on free plans.

## Why the extension asks for broad permissions

The extension needs access to all websites so it can watch requests, cookies and cookie banners on any page you open. It only works on your own browsing, on your own computer, until you press a save or sync button.

## Deleting your data

Ask the person who runs the server to delete your account and everything linked to it. You can also log out in the extension to remove your login from your browser.

## Changes

If this note changes, the date below changes too.

Last updated: December 2026
