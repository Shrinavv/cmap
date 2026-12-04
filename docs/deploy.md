# Putting CMAP online (free)

This page shows how to host CMAP so people can use it with just a link. Everything here has a free plan. You do this once.

You will set up three things:

| Piece | Where | What it is |
|---|---|---|
| Database | MongoDB Atlas | stores everything |
| Backend | Render, as a **Web Service** | runs `backend/` |
| Dashboard | Render, as a **Static Site** | runs `dashboard/` |

The extension is not hosted. You give people a zip (see the end).

## Free plan facts to know

- **Render web service sleeps** after 15 minutes without visitors. The next visit takes about a minute to wake it. Render gives 750 free hours a month per workspace. See [Render free plan](https://render.com/docs/free).
- **Atlas free cluster (M0)** has 0.5 GB of storage and 100 operations per second. It pauses after 30 days with no connections. See [Atlas free limits](https://mongodb.com/docs/atlas/reference/free-shared-limitations/).
- Free plans change. Check the pages above if something behaves differently.

## The two addresses (do not mix them up)

| Name | Set on | What it is | Example |
|---|---|---|---|
| `VITE_API_URL` | the dashboard (static site) | the **backend** address, **ending in `/api`** | `https://cmap-backend.onrender.com/api` |
| `CORS_ORIGINS` | the backend (web service) | the **dashboard** address, **nothing after the name** (no `/`, no `/api`) | `https://my-app-dashboard.onrender.com` |

## Step 1: Database (Atlas)

Follow [backend/setup.md](backend/setup.md), option A. In **Network Access**, allow `0.0.0.0/0` (Render's addresses change). Keep the connection string handy. Put a database name like `cmap` before the `?`.

## Step 2: Backend on Render

1. Sign up at https://render.com with GitHub.
2. **New +**, then **Web Service**, then connect the `cmap` repo.
3. Fill in:

| Field | Value |
|---|---|
| Name | `cmap-backend` |
| Region | the closest one to your users |
| Branch | `master` |
| Root Directory | `backend` |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Instance Type | Free |

4. Add environment variables:

| Key | Value |
|---|---|
| `MONGO_URI` | your Atlas connection string |
| `JWT_SECRET` | a long random sentence |
| `CORS_ORIGINS` | `http://localhost:5173` for now, fixed in step 4 |
| `NODE_VERSION` | `22` (optional) |

   Do **not** set `PORT`. Leave `EMAIL_USER`, `EMAIL_PASS` and `EXTENSION_ID` empty (see "Safe settings for a test").
5. Click **Create Web Service**. When the logs show `Backend running` and `MongoDB ... connected`, it is **Live**.
6. Check: open `<your backend link>/health`. You should see `{"ok":true,"db":true,...}`. `db:false` means the server runs but cannot reach MongoDB (check `MONGO_URI` and Atlas Network Access).

## Step 3: Dashboard on Render (Static Site)

1. **New +**, then **Static Site**, then the same repo.
2. Fill in:

| Field | Value |
|---|---|
| Name | `my-app-dashboard` (any name) |
| Branch | `master` |
| Root Directory | `dashboard` |
| Build Command | `npm install && npm run build` |
| Publish Directory | `dist` |

3. Add the environment variable `VITE_API_URL` = your backend link plus `/api`.
4. Open the static site, go to **Redirects/Rewrites**, and add: Source `/*`, Destination `/index.html`, Action **Rewrite**. Without it, refreshing a page like `/consent` shows "Not Found".
5. Deploy. Whenever you change `VITE_API_URL`, use **Save, rebuild, and deploy**, because Vite bakes it in at build time.

## Step 4: Tell the backend about the dashboard

On the backend service, open **Environment**, set `CORS_ORIGINS` to the dashboard link (copy it from the page, no `/` at the end), and **Save and deploy**. To allow localhost too, use a comma: `https://my-app-dashboard.onrender.com,http://localhost:5173`.

## Step 5: Make an admin

1. Register your own account on the hosted dashboard.
2. On your own computer, put the Atlas connection string in `backend/.env` as `MONGO_URI`.
3. Run:
   ```
   cd backend
   node scripts/makeAdmin.js you@example.com
   ```

## Step 6: The extension

1. In `extension/auth.js`, set the defaults to your links:
   ```js
   const DEFAULTS = {
     backendUrl: 'https://YOUR-BACKEND.onrender.com/api',
     dashboardUrl: 'https://my-app-dashboard.onrender.com'
   };
   ```
   The backend address ends in `/api`. The dashboard address has nothing after the name.
2. Commit and push.
3. Zip everything **inside** the `extension` folder and send it. People install it as in [extension/install.md](extension/install.md).
4. If you tried the extension before, open its **Account** tab and replace the old saved addresses, because saved ones win over the defaults.

## Safe settings for a test

| Setting | Value | Why |
|---|---|---|
| `EMAIL_USER`, `EMAIL_PASS` | empty | Complaints are saved but no email is sent, so testers cannot email real companies by accident. |
| `EXTENSION_ID` | empty | An unpacked extension gets a different ID on every computer, so a fixed ID would block everyone. |
| `DPDP_ALLOW_PRIVATE_HOSTS` | not set | Keeps the email finder away from private network addresses. |
| Atlas Network Access `0.0.0.0/0` | fine for a test | Tighten it before a real launch. |

## Notes for a hosted server

- The server uses `trust proxy` so the limits count each visitor's own address. Do not remove it on Render.
- The limit counters live in memory and reset when the free server sleeps and restarts.

## Updating after a change

Push to GitHub. Render rebuilds both services by itself (Settings, **Auto-Deploy**, **On Commit**). If not, use **Manual Deploy**, then **Deploy latest commit**. Extension changes need a new zip.

## If something goes wrong

| Symptom | Likely cause | Fix |
|---|---|---|
| Login shows "Cannot reach the server" or a yellow bar | the server is asleep or the address is wrong | Wait a minute (the bar goes away when it is awake). If it stays, check `VITE_API_URL` and open `<backend>/health`. |
| Login does nothing | wrong address, CORS, or the server is asleep | Open the browser's Network tab (F12). A request to `localhost` means `VITE_API_URL` is not set or the dashboard was not rebuilt. A CORS message means `CORS_ORIGINS` does not match the dashboard link exactly. A request that stays pending means the server is waking up. |
| Backend exits at start with a Mongo error | Atlas blocks Render, or the password in `MONGO_URI` is wrong | Allow `0.0.0.0/0` in Network Access and check the string. |
| `Cannot find module` in the build | Root Directory is wrong | Set it to `backend` or `dashboard`. |
| Page refresh shows Not Found | no rewrite rule | Add the rule from step 3. |
| Extension says it cannot reach the backend | wrong address in the Account tab | Fix the addresses and press Save. |

More: [troubleshooting.md](troubleshooting.md). What the tool can and cannot do: [known-limits.md](known-limits.md). What data it keeps: [PRIVACY.md](../PRIVACY.md).

