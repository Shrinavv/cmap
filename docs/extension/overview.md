# Extension: Overview

The extension is a small add-on for Chrome, Edge, Brave and other Chromium browsers. It lives in the `extension/` folder. It is plain JavaScript, no build step, no `npm install`.

It is a **Manifest V3** extension. The name shown in the browser is **Cookie CMP Dashboard v2** (version 2.0).

## What it does

1. Log in or register (same accounts as the dashboard).
2. Lists **every cookie in your browser** (all websites).
3. Search the list by domain or name.
4. Delete one cookie.
5. Delete all cookies currently shown after a search.
6. **Sync to Dashboard**: sends all cookies to the backend so you can see them on the dashboard.

The list is read fresh each time you open the popup, so it is always current at that moment. It does not update while the popup is open.

## Files

```
extension/
├── manifest.json     the add-on description and permissions
├── popup.html        the popup window
├── popup.js          list, search, delete, sync, login buttons
├── auth.js           talks to the backend: login, register, sync; saves the token
├── styles.css        looks
└── background.js     a service-worker script that is NOT connected right now
```

## Permissions it asks for (`manifest.json`)

| Permission | Why |
|---|---|
| `cookies` | Read and delete cookies. |
| `storage` | Remember your login token in the browser. |
| `tabs`, `activeTab` | Listed in the manifest. The current code does not use tab features. |
| `<all_urls>` (host permission) | Needed to read cookies of every website. |

Because it can read all cookies, only install it from code you trust and have read.

## What is stored where

- **Browser storage (`chrome.storage.local`):** your `token` and `user`. Removed on Logout.
- **Backend:** the cookies you sync (values cut to 100 characters).
- Nothing else is saved by the extension.

## About `background.js`

`background.js` has code for getting and deleting cookies by message. But `manifest.json` does not have a `background` entry, so the browser never loads it. The popup does all the work by itself. It is safe to ignore.

## The backend address

`auth.js` line 2 has:

```js
const BACKEND_URL = 'http://localhost:5000/api';
```

So the extension only works with a backend on port 5000 on the same computer unless you change that line.

Next: [Install](install.md)
