# CMAP

CMAP is a cookie manager. It has three parts that work together:

| Part | What it is | Where |
|---|---|---|
| **Extension** | A browser add-on. It shows every cookie in your browser, lets you delete them, and sends a copy to the server. | `extension/` |
| **Backend** | A server (Node.js + Express + MongoDB). It stores users, cookies, consents and complaints. | `backend/` |
| **Dashboard** | A website (React). You log in and see the cookies you synced. You can also file a complaint against a website. | `dashboard/` |

It also lets you file a **grievance** (a complaint) against a website. This is based on India's data protection law, the DPDP Act 2023. The backend tries to find the website's Data Protection Officer email and sends them your complaint.

---

## How the parts connect

```
 Browser                       Your computer
+-----------+   Sync button   +-----------+      +-----------+
| Extension | --------------> |  Backend  | <--> |  MongoDB  |
+-----------+                 |  :5000    |      +-----------+
                              +-----------+
                                   ^
                                   | reads data
                              +-----------+
                              | Dashboard |
                              |  :5173    |
                              +-----------+
```

1. You log in on the extension and press **Sync to Dashboard**.
2. The extension sends your cookies to the backend. The backend saves them in MongoDB.
3. You open the dashboard in a browser tab, log in with the same account, and see them.

---

## What you need first

- **Node.js 20.19 or newer** (this also installs `npm`). Download from https://nodejs.org. Check with `node -v`.
- **Git** (only if you want to clone). Check with `git --version`.
- **MongoDB**, one of:
  - a free MongoDB Atlas cloud database, or
  - MongoDB installed on your own computer.
- **A Chromium browser** for the extension: Chrome, Edge, Brave or similar.
- (Optional) A Gmail account with an App Password, only if you want to test the complaint email.

Works on Windows, macOS and Linux. The commands below are the same on all three unless a note says otherwise.

---

## Quick start

### 1. Get the code

```
git clone https://github.com/Shrinavv/cmap.git
cd cmap
```

### 2. Set up the backend

```
cd backend
npm install
```

Make your settings file. The sample file is called `.sample.env` and must be copied to `.env`:

- Windows (Command Prompt): `copy .sample.env .env`
- Windows (PowerShell), macOS, Linux: `cp .sample.env .env`

Open `.env` in any text editor and fill it in. Minimum that works:

```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/cmap
JWT_SECRET=any-long-random-sentence
EMAIL_USER=
EMAIL_PASS=
DPDP_DEBUG=1
```

(That `MONGO_URI` is for MongoDB installed on your own computer. For Atlas, see [docs/backend/setup.md](docs/backend/setup.md).)

Start it:

```
npm run dev
```

You should see `Backend running on http://localhost:5000` and `MongoDB Atlas connected`. Leave this window open.

### 3. Set up the dashboard

Open a **new** terminal window:

```
cd cmap/dashboard
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

### 4. Install the extension

1. Open `chrome://extensions` (Edge: `edge://extensions`, Brave: `brave://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Pick the `extension` folder.
5. Click the extension icon in the toolbar.

### 5. Try it

1. On the dashboard, click **Register** and make an account.
2. In the extension popup, log in with the same email and password.
3. Click **Sync to Dashboard**.
4. Go back to the dashboard and refresh. Your cookies are there.

A full step-by-step test is in [docs/testing.md](docs/testing.md).

---

## Warning before you click things

- In the extension, **Delete All Filtered deletes every cookie you can see in the list**. If the search box is empty, that is *all cookies in your browser* and you will be logged out of every website. Type a search word first.
- If you file a grievance against a real website, **an email may really be sent** to that website. To test safely, leave `EMAIL_USER` and `EMAIL_PASS` empty in `.env`. The complaint is still saved, just no email goes out.

---

## Documentation

Everything is in the [docs](docs/README.md) folder.

| Topic | Page |
|---|---|
| Docs home | [docs/README.md](docs/README.md) |
| **Backend** | |
| What it does and how it is laid out | [docs/backend/overview.md](docs/backend/overview.md) |
| Install, `.env`, MongoDB, run | [docs/backend/setup.md](docs/backend/setup.md) |
| Every API URL with examples | [docs/backend/api.md](docs/backend/api.md) |
| Database tables | [docs/backend/database.md](docs/backend/database.md) |
| How complaint emails are found and sent | [docs/backend/grievance-email.md](docs/backend/grievance-email.md) |
| **Dashboard** | |
| What it does and how it is laid out | [docs/dashboard/overview.md](docs/dashboard/overview.md) |
| Install and run | [docs/dashboard/setup.md](docs/dashboard/setup.md) |
| Every page and button | [docs/dashboard/pages.md](docs/dashboard/pages.md) |
| **Extension** | |
| What it does and how it is laid out | [docs/extension/overview.md](docs/extension/overview.md) |
| Install in your browser | [docs/extension/install.md](docs/extension/install.md) |
| Every button | [docs/extension/usage.md](docs/extension/usage.md) |
| **Everything else** | |
| Test the whole project yourself | [docs/testing.md](docs/testing.md) |
| Problems and fixes | [docs/troubleshooting.md](docs/troubleshooting.md) |
| Things that do not work yet or are unsafe | [docs/known-limits.md](docs/known-limits.md) |

---

## Folder map

```
cmap/
├── README.md
├── docs/                 all documentation
├── backend/
│   ├── server.js         starts the server
│   ├── .sample.env       copy this to .env
│   ├── config/db.js      connects to MongoDB
│   ├── middleware/auth.js  checks the login token
│   ├── models/           database shapes (User, Cookie, Consent, Grievance)
│   ├── routes/           URL lists (auth, cookies, consent)
│   └── controllers/      the code behind each URL
├── dashboard/
│   ├── index.html
│   └── src/
│       ├── App.jsx       page list
│       ├── api/client.js talks to the backend
│       ├── store/        saves login in the browser
│       ├── components/   Navbar, CookieTable, ConsentCard, ProtectedRoute
│       └── pages/        Login, Register, Dashboard, Consent, AdminGrievances
└── extension/
    ├── manifest.json     tells the browser what the add-on is
    ├── popup.html        the popup window
    ├── popup.js          popup logic
    ├── auth.js           login and sync calls to the backend
    ├── background.js     not used right now
    └── styles.css
```

---

## Tech used

- Backend: Node.js, Express 5, Mongoose (MongoDB), JSON Web Tokens, bcryptjs, Nodemailer, Cheerio, pdf-parse
- Dashboard: React 19, Vite, React Router, Zustand, Axios
- Extension: plain JavaScript, Manifest V3

## Author

Shriyansh Bole. The `package.json` files say the licence is ISC.
