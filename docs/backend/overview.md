# Backend: Overview

The backend is a small web server. It lives in the `backend/` folder. It is written in Node.js with Express. It stores everything in MongoDB.

It has no screen. The dashboard and the extension talk to it over HTTP.

## What it does

1. **Accounts.** Register and login. Passwords (8 characters or more) are stored scrambled (hashed with bcrypt), never as plain text. Emails are stored in lower case. After login you get a token that lasts 7 days.
2. **Reports.** Saves the website privacy reports sent by the extension (a summary only) and gives them back to the dashboard. Can also show what other saved reports say about the same website.
3. **Grievance contact search.** Runs the crawler to find a website's DPO or grievance email and any privacy request form (a link, never submitted) and returns them to the extension.
4. **Cookies.** Saves the list of cookie **names** (with domain, purpose and flags) sent by the extension. Gives the list back to the dashboard. Cookie values are never stored.
5. **Consents.** Saves whether a user said yes or no to a type of cookie (necessary, analytics, marketing, preferences).
6. **Grievances.** Saves a complaint about a website. In the background it looks for that website's privacy officer email and sends the complaint by email.
7. **Admin.** A user with role `admin` can see all complaints and change their status or reply.

## Folder map

```
backend/
├── server.js                 starts everything
├── package.json              list of packages and the npm commands
├── .sample.env               example settings (copy to .env)
├── config/
│   └── db.js                 connects to MongoDB
├── middleware/
│   ├── auth.js               checks the token on protected URLs
│   └── admin.js              lets only admins through
├── models/
│   ├── User.js
│   ├── Cookie.js
│   ├── Consent.js
│   ├── Grievance.js
│   └── SiteReport.js         one saved privacy report
├── routes/
│   ├── auth.js               /api/auth/...
│   ├── cookies.js            /api/cookies/...
│   ├── consent.js            /api/consent/...
│   └── reports.js            /api/reports/...
├── controllers/
│   ├── authController.js     register, login
│   ├── cookieController.js   sync, list
│   ├── consentController.js  consents, grievances, DPO email finder
│   └── reportController.js   save / list reports, domain summary, contact search
└── scripts/
    └── makeAdmin.js          turns a user into an admin
```

## What happens when `server.js` starts

1. Reads `.env`.
2. Turns on CORS with an **allow-list**: the dashboard origin(s) in `CORS_ORIGINS` (default `http://localhost:5173`), and browser extensions (any extension, or only the one in `EXTENSION_ID` if you set it). Other websites are not allowed.
3. Turns on JSON reading, up to 2 MB per request.
4. Connects to MongoDB using `MONGO_URI`. If it cannot connect, it prints the error and **stops**.
5. Mounts four groups of URLs: `/api/auth`, `/api/cookies`, `/api/consent`, `/api/reports`.
6. Listens on `PORT` (5000 if `PORT` is not set).

## How a protected request works

Most URLs need a login. This is what happens:

1. The client sends the header `Authorization: Bearer <token>`.
2. `middleware/auth.js` checks the token with `JWT_SECRET`.
3. It loads that user from the database (without the password) and puts it on the request as `req.user`. If the user no longer exists, the answer is 401.
4. For admin-only URLs, `middleware/admin.js` then checks `req.user.role === 'admin'`, otherwise 403.
5. The controller runs.

No token gives `401 {"message":"No token"}`. A bad or expired token gives `401 {"message":"Invalid token"}`.

## npm commands

Run these inside `backend/`.

| Command | What it does |
|---|---|
| `npm install` | Downloads the packages. Do this once. |
| `npm run dev` | Starts the server with `nodemon`. It restarts by itself when you save a file. |
| `npm start` | Starts the server once with plain `node`. |
| `node scripts/makeAdmin.js you@example.com` | Makes an existing user an admin. |

## Packages

| Package | Used for |
|---|---|
| express | the web server |
| cors | controls which addresses may call the server |
| dotenv | reads `.env` |
| mongoose | talks to MongoDB |
| bcryptjs | scrambles passwords |
| jsonwebtoken | makes and checks tokens |
| nodemailer | sends the complaint email through Gmail |
| cheerio | reads web pages to find the privacy officer email |
| pdf-parse | reads PDF privacy policies |
| validator | installed but not used in the code right now |
| nodemon (dev only) | auto-restart |

No new packages were needed for the reports feature.

Next: [Setup](setup.md)
