# CMAP

CMAP helps a person see **what data a website takes when they open it**, who else receives it, and how that compares with India's DPDP Act 2023. It has four parts that work together:

| Part | What it is | Where |
|---|---|---|
| **Extension** | A browser add-on (Manifest V3). On any website it shows a **privacy report**: data taken, third parties, cookies, and DPDP checks with a grade. It also has a cookie manager. | `extension/` |
| **Backend** | A server (Node.js + Express + MongoDB). It stores users, saved reports, synced cookie names, consents and complaints. It also finds a website's grievance / DPO email or its privacy request form (OneTrust, TrustArc, ...). | `backend/` |
| **Dashboard** | A website (React). You log in, see your saved website reports and synced cookies, and file a complaint against a website. | `dashboard/` |
| **Docs** | Everything explained step by step. | `docs/` |

It also lets you file a **grievance** (a complaint) against a website. The backend tries to find the website's Data Protection Officer email and sends them your complaint.

> The report shows what a **browser can observe**. It is a readiness indicator, not legal advice. See [docs/known-limits.md](docs/known-limits.md).

---

## How the parts connect

```
 Browser                                   Your computer
+-----------------------+   Save report   +-----------+      +-----------+
| Extension             | --------------> |  Backend  | <--> |  MongoDB  |
|  - watches the page   |   Sync cookies  |  :5000    |      +-----------+
|  - builds the report  |   Find contact  +-----------+
+-----------------------+                       ^
  works alone, no login                         | reads data
  needed for the report                   +-----------+
                                          | Dashboard |
                                          |  :5173    |
                                          +-----------+
```

1. Open any website. The extension quietly watches requests, cookies, forms and the cookie banner.
2. Click the extension icon. You get the privacy report. **No account is needed for this.**
3. Log in (in the extension's Account tab) to **Save to dashboard**, **Sync cookie names**, or **Find grievance contact**.
4. Open the dashboard to see saved reports and to file a complaint.

---

## Try it online

You do not need to install anything to look at the dashboard:

- Dashboard: https://my-app-dashboard-nc8j.onrender.com
- Extension: download `cmap-extension.zip` from the [Releases page](../../releases), unzip it, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the folder.

The free server goes to sleep when nobody uses it, so the first login can take about a minute. The dashboard and the extension show a yellow "waking up" bar while that happens. Chrome, Edge and Brave on a computer only. See [PRIVACY.md](PRIVACY.md) for what is stored.

## What you need first

- **Node.js 20.19 or newer** (this also installs `npm`). Download from https://nodejs.org. Check with `node -v`.
- **MongoDB**, one of: a free MongoDB Atlas cloud database, or MongoDB installed on your own computer.
- **Google Chrome 111 or newer**, or Edge or Brave of the same age. The extension uses features older versions do not have.
- **Git** (only if you want to clone). Check with `git --version`.
- (Optional) A Gmail account with an App Password, only if you want the complaint email to be really sent.

Works on Windows, macOS and Linux. The commands are the same on all three unless a note says otherwise.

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

Make your settings file. The sample file is `.sample.env` and must be copied to `.env`:

- Windows (Command Prompt): `copy .sample.env .env`
- Windows (PowerShell), macOS, Linux: `cp .sample.env .env`

Open `.env` and fill it in. Minimum that works:

```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/cmap
JWT_SECRET=any-long-random-sentence
EMAIL_USER=
EMAIL_PASS=
DPDP_DEBUG=1
CORS_ORIGINS=http://localhost:5173
EXTENSION_ID=
```

(That `MONGO_URI` is for MongoDB on your own computer. For Atlas see [docs/backend/setup.md](docs/backend/setup.md).)

Start it:

```
npm run dev
```

You should see `Backend running on http://localhost:5000`. Leave this window open.

### 3. Set up the dashboard

Open a **new** terminal window:

```
cd cmap/dashboard
npm install
npm run dev
```

Open http://localhost:5173.

### 4. Install the extension

1. Open `chrome://extensions` (Edge: `edge://extensions`, Brave: `brave://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and pick the `extension` folder.
4. Pin it with the puzzle-piece icon in the toolbar.

If you had an older CMAP version loaded, **Remove** it first.

### 5. Try it

1. Open a busy website (a news or shopping site) and **reload it once**, so the extension sees the page from the start.
2. Wait about 5 seconds, **do not click the cookie banner yet**, and click the extension icon.
3. You should see a grade, the data the page takes, the third parties, and the DPDP checks.
4. On the dashboard click **Register** (password of 8 or more characters), then log in the same way in the extension's **Account** tab.
5. In the report click **Save to dashboard**. Open **Reports** on the dashboard to see it.

A full step-by-step test is in [docs/testing.md](docs/testing.md).

**Automatic tests:** run `npm install` once inside `backend/`, then `npm test` in the project root. The same tests run on GitHub for every push. Rules for changing the code (for people and AI agents) are in [AGENTS.md](AGENTS.md).

### 6. Make an admin (optional)

Register normally first, then in `backend/`:

```
node scripts/makeAdmin.js you@example.com
```

Log out and in again. An **Admin Grievances** link appears.

---

## Warning before you click things

- In the extension's Cookies tab, **Delete all filtered** only works after you type a search word, and it asks you to confirm. Even so, deleting cookies logs you out of those websites.
- If you file a grievance against a real website, **an email may really be sent** to that website. To test safely, leave `EMAIL_USER` and `EMAIL_PASS` empty in `.env`. The complaint is still saved, just no email goes out.
- Cookie **values** are never uploaded. Only names, domains, flags and the purpose label are.

---

## Documentation

Everything is in the [docs](docs/README.md) folder.

| Topic | Page |
|---|---|
| Docs home | [docs/README.md](docs/README.md) |
| How findings are made and how sure they are | [docs/methodology.md](docs/methodology.md) |
| **Extension** | |
| What it does and how it is laid out | [docs/extension/overview.md](docs/extension/overview.md) |
| How it sees what a website does | [docs/extension/how-it-works.md](docs/extension/how-it-works.md) |
| Every DPDP check, score and grade | [docs/extension/dpdp-checks.md](docs/extension/dpdp-checks.md) |
| Install in your browser | [docs/extension/install.md](docs/extension/install.md) |
| Every tab and button | [docs/extension/usage.md](docs/extension/usage.md) |
| **Backend** | |
| What it does and how it is laid out | [docs/backend/overview.md](docs/backend/overview.md) |
| Install, `.env`, MongoDB, run | [docs/backend/setup.md](docs/backend/setup.md) |
| Every API URL with examples | [docs/backend/api.md](docs/backend/api.md) |
| Database tables | [docs/backend/database.md](docs/backend/database.md) |
| How complaint emails and request forms are found and sent | [docs/backend/grievance-email.md](docs/backend/grievance-email.md) |
| **Dashboard** | |
| What it does and how it is laid out | [docs/dashboard/overview.md](docs/dashboard/overview.md) |
| Install and run | [docs/dashboard/setup.md](docs/dashboard/setup.md) |
| Every page and button | [docs/dashboard/pages.md](docs/dashboard/pages.md) |
| **Everything else** | |
| Put it online for free | [docs/deploy.md](docs/deploy.md) |
| Test the whole project yourself | [docs/testing.md](docs/testing.md) |
| Problems and fixes | [docs/troubleshooting.md](docs/troubleshooting.md) |
| Things that do not work yet or are unsafe | [docs/known-limits.md](docs/known-limits.md) |

---

## Folder map

```
cmap/
├── Readme.md
├── AGENTS.md                  rules for changing the code (people and AI agents)
├── package.json               only runs the tests: npm test
├── tests/                     automatic tests
├── .github/workflows/ci.yml   runs the tests and builds the dashboard on every push
├── docs/                      all documentation
├── backend/
│   ├── server.js              starts the server
│   ├── .sample.env            copy this to .env
│   ├── config/db.js           connects to MongoDB
│   ├── middleware/
│   │   ├── auth.js            checks the login token
│   │   └── admin.js           only lets admins through
│   ├── models/                User, Cookie, Consent, Grievance, SiteReport
│   ├── routes/                auth, cookies, consent, reports
│   ├── controllers/           code behind each URL (+ the DPO email finder)
│   └── scripts/makeAdmin.js   turns a user into an admin
├── dashboard/
│   ├── index.html
│   └── src/
│       ├── App.jsx            page list
│       ├── api/client.js      talks to the backend
│       ├── store/             saves login in the browser
│       ├── components/        Navbar, CookieTable, ConsentCard, ProtectedRoute
│       └── pages/             Login, Register, Dashboard, Reports, Consent, AdminGrievances
└── extension/
    ├── manifest.json          tells the browser what the add-on is
    ├── background.js          service worker: watches requests and cookies per tab
    ├── hook.js                runs inside the page: sees location, camera, canvas, JS cookies
    ├── content.js             reads forms, cookie banner, privacy links
    ├── data/                  tracker list and cookie rules (data only)
    ├── rules.js               domain, tracker and cookie functions, form-field detectors
    ├── channels.js            finds privacy request forms on a page read by your browser
    ├── analyzer.js            turns what was seen into the report and DPDP checks
    ├── popup.html / popup.js  the popup (Report, Cookies, Account tabs)
    ├── auth.js                login and backend calls
    └── styles.css
```

---

## Tech used

- Backend: Node.js, Express 5, Mongoose (MongoDB), JSON Web Tokens, bcryptjs, Nodemailer, Cheerio, pdf-parse
- Dashboard: React 19, Vite, React Router, Zustand, Axios
- Extension: plain JavaScript, Manifest V3 (service worker, `webRequest` in observe-only mode, content scripts)

## Author

Shriyansh Bole. The licence is ISC.
