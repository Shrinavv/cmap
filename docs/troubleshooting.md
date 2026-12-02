# Troubleshooting

## Backend

| What you see | Why | Fix |
|---|---|---|
| `Cannot find module ...` | Packages are not installed. | Run `npm install` inside `backend/`. |
| `'nodemon' is not recognized` or `nodemon: command not found` | `npm install` was not run or failed. | Run `npm install` again. Or use `npm start`. |
| Backend stops right after start, with a long MongoDB error | `MONGO_URI` is empty, wrong, or MongoDB is not reachable. | Check `backend/.env`. For Atlas, check the password and that your IP is allowed under Network Access. For local MongoDB, check it is running. |
| `MongooseServerSelectionError` | Same as above. | Same as above. |
| `The uri parameter ... must be a string, got "undefined"` | `.env` is missing or not in `backend/`. | Copy `.sample.env` to `.env` inside `backend/`. The name must be exactly `.env`. |
| Windows made the file `.env.txt` | Notepad added `.txt`. | Rename it to `.env`. Turn on "File name extensions" in File Explorer to see. |
| `Error: secretOrPrivateKey must have a value` | `JWT_SECRET` is empty. | Put any text for `JWT_SECRET` and restart. |
| `EADDRINUSE: address already in use :::5000` | Something else uses port 5000 (on macOS, AirPlay Receiver often does). | Stop that program, or set another `PORT` in `.env` and update the address in the dashboard (`client.js`) and the extension (Account tab). |
| I cannot see `.sample.env` | Dot files are hidden. | macOS/Linux: `ls -a`. Windows: turn on "Hidden items" in File Explorer. |
| `Cannot find module '../middleware/admin.js'` | The new files were not copied. | Make sure `backend/middleware/admin.js`, `models/SiteReport.js`, `controllers/reportController.js` and `routes/reports.js` exist. |
| Dashboard or extension gets blocked with a CORS error in the browser console | The backend does not allow that address. | Add the dashboard address to `CORS_ORIGINS` in `.env` and restart. If you set `EXTENSION_ID`, check it matches the ID on `chrome://extensions`. |
| `413` / "request entity too large" | Body bigger than 2 MB. | Should not happen with normal use. |
| Email not sent | `EMAIL_USER`/`EMAIL_PASS` empty or wrong. | Use a Gmail App Password, see [backend setup](backend/setup.md#how-to-get-a-gmail-app-password-only-if-you-want-emails). Look for `Email sending failed (non-blocking)` in the terminal for the reason. |
| `Invalid login: 535 ...` in the terminal | Gmail refused the password. | Make a new App Password. A normal Gmail password does not work. |
| Grievance saved but no crawl lines | `DPDP_DEBUG` is not `1`. | Set `DPDP_DEBUG=1` and restart. |
| `homepage could not be fetched` | The website did not open (or it is a private address). | Normal for fake domains. When filing a grievance, guessed emails are used instead. |
| `makeAdmin.js` says "No user with that email" | The user is not registered, or the email has capital letters you typed differently. | Register first. Emails are stored in lower case. |
| Old account will not log in | Emails are now compared in lower case, so an old account saved with capital letters no longer matches. | Register again, or lower-case the email in MongoDB. |

## Dashboard

| What you see | Why | Fix |
|---|---|---|
| `vite: command not found` or `Cannot find module` | Packages not installed. | `npm install` inside `dashboard/`. |
| Vite or Node says the version is too old | Node is older than 20.19. | Install a newer Node from https://nodejs.org. |
| Login says `Login failed` (no other message) | Backend is not running, not on port 5000, or blocks this address (CORS). | Start the backend. Open the browser dev tools (F12), Network tab, and look at the red request. Check `CORS_ORIGINS`. |
| Login says `Invalid credentials` | Wrong email or password, or you cleared the database. | Register again. |
| Cookie table is empty | You have not synced yet. | Log in on the extension, Account tab, **Sync cookie list**, then reload. |
| Reports page is empty | Nothing saved yet. | In the extension report press **Save to dashboard** while logged in with the **same account**. |
| Cookie table is empty and it worked before | Your token is older than 7 days. | Click Logout and log in again. |
| Stuck on a white page | A browser error. | Press F12, open Console and read the red message. |
| Admin page table is empty | You are not an admin, or no grievances exist. | Run `node scripts/makeAdmin.js your@email` in `backend/`, then log out and in. |
| Browser fills the email and password boxes on the login page | The browser's saved logins. | This is the browser, not CMAP. Remove the saved login in the browser's password manager. |

## Extension

| What you see | Why | Fix |
|---|---|---|
| Cannot find **Load unpacked** | Developer mode is off. | Turn on **Developer mode** on the extensions page. |
| `Manifest file is missing or unreadable` | You picked the wrong folder. | Pick the folder that has `manifest.json` directly inside: `cmap/extension`. |
| Error mentioning `world`, `MAIN` or `content_scripts` | Your browser is older than version 111. | Update Chrome, Edge or Brave. |
| Red **Errors** button on the extension card | A script problem. | Click it and read the message. For the popup, right-click the popup, choose **Inspect**, and look at the Console. For the background, click **service worker** on the extension card. |
| Popup says "Open a normal website (http/https)..." | You are on `chrome://`, the new-tab page, the Web Store, or a local file. | Open a normal website tab. |
| Report is empty or very small | The tab was open before the extension was loaded or reloaded. | Reload the website tab, wait 5 seconds, open the popup again. |
| Yellow "reload the page" warning | The extension did not see the page from the start. | Reload the website tab. |
| Everything shows as "before your choice" | You have not clicked the banner, or the banner was not recognised. | Click Accept or Reject on the banner and press **Rescan**. Banners in iframes or shadow DOM (some consent tools) are not detected. |
| No red number on the icon | No tracking-type services were seen. | Fine. Try a news site. |
| Report says "no privacy link found" but the site has one | The link is in a part of the page that did not load, or has unusual wording. | It is a warning, not a verdict. |
| Popup shows "Cannot reach the backend at ..." | Backend not running, or the address is wrong. | Start the backend. In Account, **Server addresses**, check the backend address ends with `/api`. |
| "Session expired. Please log in again." | Your token is older than 7 days. | Log in again in the Account tab. |
| Save works but the dashboard Reports page is empty | You logged in with a different account on each. | Use the same email on both. |
| **Find grievance contact** says "Please wait a few seconds" | One search per 10 seconds. | Wait and try again. |
| **Find grievance contact** finds nothing | The site has no email in its pages, or blocks crawlers, or builds pages with JavaScript. | Open the site's privacy policy page yourself. |
| I clicked Delete all filtered and many sites logged out | You deleted cookies for those sites. | Log in to them again. The button needs a search word and a confirmation. |
| Popup looks stale after a code change | The extension keeps the old files. | Click the reload icon on the extension card, then reload the website tab. |
| Incognito does not show a report | Extensions do not run in private windows unless you allow them. | On the extensions page, open Details and turn on **Allow in Incognito**. Incognito cookies are in a separate store. |

## Still stuck?

Open the terminal where the backend runs and read the last lines. Then press F12 in the browser, open the **Network** tab, repeat the action, and click the failed request. The **Response** tab shows the server's message. For extension problems, open `chrome://extensions`, click **Errors** or **service worker** on the extension card, and read the Console.
