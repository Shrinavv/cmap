# Dashboard: Setup

Works on Windows, macOS and Linux.

## Before you start

- Node.js 20.19 or newer (`node -v`). See [backend setup](../backend/setup.md#1-install-nodejs).
- The backend must be running on port 5000. See [backend setup](../backend/setup.md). Without it, login will fail.

## Install and run

Open a terminal (a new one, leave the backend one open):

```
cd cmap/dashboard
npm install
npm run dev
```

Vite prints something like:

```
  VITE ready
  ➜  Local:   http://localhost:5173/
```

Open that address in your browser.

> The backend only accepts calls from the dashboard address listed in `CORS_ORIGINS` (default `http://localhost:5173`). If port 5173 is busy and Vite picks 5174, add `http://localhost:5174` to `CORS_ORIGINS` in `backend/.env` (comma separated) and restart the backend. Also, the extension's "File a grievance" button opens the dashboard address saved in its Account tab (default 5173).

There is no `.env` file for the dashboard. Nothing to set.

## Build for a server (optional)

```
npm run build
```

This makes a `dist` folder with plain files. `npm run preview` serves them locally so you can check.

Before you do this for a real server, change the backend address in `src/api/client.js` (see below) and add the dashboard's address to `CORS_ORIGINS` on the backend.

## Changing the backend address

Open `dashboard/src/api/client.js`. Change this line:

```js
baseURL: 'http://localhost:5000/api',
```

Use your own address, for example `http://localhost:4000/api` if you set `PORT=4000`. The extension has its own saved address, which you change in its Account tab. See [extension install](../extension/install.md#changing-the-backend-and-dashboard-addresses).

## First login

1. Open http://localhost:5173. You are sent to `/login`.
2. Click **Register**. Fill name (optional), email, and a password of **8 or more characters**.
3. After registering you are logged in and see **My Synced Cookies**. It is empty until you sync from the extension.

To be an admin, run `node scripts/makeAdmin.js your@email` in `backend/` after registering, then log out and in again. See [pages](pages.md#admin-grievances).

Next: [Pages](pages.md)
