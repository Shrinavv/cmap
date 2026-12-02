# Dashboard: Overview

The dashboard is a website you open in your browser. It lives in the `dashboard/` folder. It is built with React and Vite.

It does not read your browser's cookies or watch websites by itself. It only shows what the **extension saved or synced** to the backend. If you never saved a report or synced, those pages are empty.

## What you can do

1. Register and log in.
2. See the **website privacy reports** you saved from the extension: grade, data taken, DPDP checks, third parties.
3. See your synced cookie list (names, purpose, company, expiry).
4. File a grievance (complaint) against a website. The domain can be filled in for you by the extension.
5. See your past grievances, their status, and any reply.
6. If you are an admin: see everyone's grievances, write replies and change their status.

## Folder map

```
dashboard/
├── index.html                 the one HTML page
├── package.json               packages and npm commands
└── src/
    ├── main.jsx               starts React
    ├── App.jsx                the list of pages (routes)
    ├── api/client.js          Axios setup: backend address + token header
    ├── store/authStore.js     keeps token and user, saved in localStorage
    ├── hooks/useAuth.js       small helper around the store (not used by any page right now)
    ├── components/
    │   ├── Navbar.jsx         top bar
    │   ├── ProtectedRoute.jsx sends you to /login if you have no token
    │   ├── CookieTable.jsx    the synced cookie table
    │   └── ConsentCard.jsx    one consent box
    └── pages/
        ├── Login.jsx
        ├── Register.jsx
        ├── Dashboard.jsx      synced cookies
        ├── Reports.jsx        saved website privacy reports
        ├── Consent.jsx        consents + grievance form + my grievances
        └── AdminGrievances.jsx  admin table
```

## How it works

- **Backend address.** `src/api/client.js` sends every call to `http://localhost:5000/api`. It is written directly in that file.
- **Login memory.** After login or register, the token and user are saved in the browser's `localStorage` (keys `token` and `user`). Axios adds the token to every request.
- **Protected pages.** `ProtectedRoute` only checks that a token exists in the browser. It does not check if the token is still valid.
- **Logout.** Removes `token` and `user` from `localStorage` and goes to `/login`.

## npm commands

Run inside `dashboard/`.

| Command | What it does |
|---|---|
| `npm install` | Downloads the packages. Once. |
| `npm run dev` | Starts the dev server at http://localhost:5173. |
| `npm run build` | Makes the final files in `dashboard/dist`. |
| `npm run preview` | Serves the built files so you can look at them. |

## Packages

| Package | Used for |
|---|---|
| react, react-dom | the screens |
| react-router-dom | moving between pages |
| axios | calling the backend |
| zustand | keeping login state |
| vite, @vitejs/plugin-react (dev) | dev server and build |

Next: [Setup](setup.md)
