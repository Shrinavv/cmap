# Backend: Overview

The backend is a small web server. It lives in the `backend/` folder. It is written in Node.js with Express. It stores everything in MongoDB.

It has no screen. The dashboard and the extension talk to it over HTTP.

## What it does

1. **Accounts.** Register and login. Passwords are stored scrambled (hashed with bcrypt), never as plain text. After login you get a token that lasts 7 days.
2. **Cookies.** Saves the list of cookies sent by the extension. Gives the list back to the dashboard.
3. **Consents.** Saves whether a user said yes or no to a type of cookie (necessary, analytics, marketing, preferences).
4. **Grievances.** Saves a complaint about a website. In the background it looks for that website's privacy officer email and sends the complaint by email.
5. **Admin.** A user with role `admin` can see all complaints.

## Folder map

```
backend/
├── server.js                 starts everything
├── package.json              list of packages and the npm commands
├── .sample.env               example settings (copy to .env)
├── config/
│   └── db.js                 connects to MongoDB
├── middleware/
│   └── auth.js               checks the token on protected URLs
├── models/
│   ├── User.js
│   ├── Cookie.js
│   ├── Consent.js
│   └── Grievance.js
├── routes/
│   ├── auth.js               /api/auth/...
│   ├── cookies.js            /api/cookies/...
│   └── consent.js            /api/consent/...
└── controllers/
    ├── authController.js     register, login
    ├── cookieController.js   sync, list
    └── consentController.js  consents, grievances, email finder
```

## What happens when `server.js` starts

1. Reads `.env`.
2. Turns on CORS for any origin, so the dashboard (port 5173) and the extension can call it.
3. Turns on JSON reading.
4. Connects to MongoDB using `MONGO_URI`. If it cannot connect, it prints the error and **stops**.
5. Mounts three groups of URLs: `/api/auth`, `/api/cookies`, `/api/consent`.
6. Listens on `PORT` (5000 if `PORT` is not set).

When it starts you will also see a few lines that start with `--- DEBUG IMPORT CHECK ---`. That is normal. It is a leftover check in `routes/consent.js`.

## How a protected request works

Most URLs need a login. This is what happens:

1. The client sends the header `Authorization: Bearer <token>`.
2. `middleware/auth.js` checks the token with `JWT_SECRET`.
3. It loads that user from the database (without the password) and puts it on the request as `req.user`.
4. The controller runs.

No token gives `401 {"message":"No token"}`. A bad or expired token gives `401 {"message":"Invalid token"}`.

## npm commands

Run these inside `backend/`.

| Command | What it does |
|---|---|
| `npm install` | Downloads the packages. Do this once. |
| `npm run dev` | Starts the server with `nodemon`. It restarts by itself when you save a file. |
| `npm start` | Starts the server once with plain `node`. |

## Packages

| Package | Used for |
|---|---|
| express | the web server |
| cors | lets other addresses call the server |
| dotenv | reads `.env` |
| mongoose | talks to MongoDB |
| bcryptjs | scrambles passwords |
| jsonwebtoken | makes and checks tokens |
| nodemailer | sends the complaint email through Gmail |
| cheerio | reads web pages to find the privacy officer email |
| pdf-parse | reads PDF privacy policies |
| validator | installed but not used in the code right now |
| nodemon (dev only) | auto-restart |

Next: [Setup](setup.md)
