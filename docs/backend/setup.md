# Backend: Setup

Works on Windows, macOS and Linux.

## 1. Install Node.js

Download the LTS version from https://nodejs.org (version 20.19 or newer). Then open a terminal and check:

```
node -v
npm -v
```

Both should print a version number.

## 2. Install the packages

```
cd cmap/backend
npm install
```

## 3. Get a MongoDB database

Pick **one**.

### Option A: MongoDB Atlas (free, in the cloud)

1. Go to https://www.mongodb.com/atlas and make a free account.
2. Create a free cluster (the M0 free tier).
3. Make a database user. Remember the username and password. Avoid special characters in the password, or they must be URL-encoded.
4. In **Network Access**, add your IP address. For quick testing you can allow `0.0.0.0/0` (anyone), but do not leave it like that for real use.
5. Click **Connect**, then **Drivers**, and copy the connection string. It looks like:
   ```
   mongodb+srv://myuser:mypassword@cluster0.abcde.mongodb.net/cmap?retryWrites=true&w=majority
   ```
   Put your own password in place of `<password>`. Put a database name (like `cmap`) after the `/`.

### Option B: MongoDB on your own computer

1. Install MongoDB Community Server from https://www.mongodb.com/try/download/community and make sure it is running.
2. Your connection string is:
   ```
   mongodb://127.0.0.1:27017/cmap
   ```
   The database `cmap` is made automatically the first time something is saved.

## 4. Make the `.env` file

The repo has a file called `.sample.env`. Copy it to `.env` (same folder, `backend/`).

- Windows Command Prompt: `copy .sample.env .env`
- Windows PowerShell, macOS, Linux: `cp .sample.env .env`

On macOS and Linux, files that start with a dot are hidden. Use `ls -a` to see them.

Open `.env` and replace each `<...>` with a real value.

| Name | What to put | Needed? |
|---|---|---|
| `PORT` | The port for the server. Use `5000`. | Optional. Default is 5000. |
| `MONGO_URI` | The connection string from step 3. | **Required.** The server will not start without it. |
| `JWT_SECRET` | Any long random sentence. It signs the login tokens. Keep it private. | **Required.** Login fails without it. |
| `EMAIL_USER` | The Gmail address that will send complaint emails. | Only for sending email. |
| `EMAIL_PASS` | A Gmail **App Password** (not your normal password). | Only for sending email. |
| `DPDP_DEBUG` | Put `1` to print every web page the email finder visits. Anything else is off. | Optional. |
| `DPDP_ALLOW_PRIVATE_HOSTS` | Put `1` to let the email finder visit `localhost` and private addresses. For local testing only. | Optional. Not in the sample file. |

Example:

```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/cmap
JWT_SECRET=my super secret sentence 12345
EMAIL_USER=
EMAIL_PASS=
DPDP_DEBUG=1
```

> **Important:** The dashboard and the extension both call `http://localhost:5000`. If you change `PORT`, you must also change it in two other places. See [Known limits](../known-limits.md#the-backend-address-is-written-in-two-files).

### How to get a Gmail App Password (only if you want emails)

1. Turn on 2-Step Verification on the Google account.
2. Go to https://myaccount.google.com/apppasswords.
3. Make an app password and copy the 16 letters.
4. Put the Gmail address in `EMAIL_USER` and the 16 letters in `EMAIL_PASS`.

If you leave these empty, everything still works. Complaints are saved. Only the email step fails, and the terminal prints `Email sending failed (non-blocking)`.

## 5. Run it

```
npm run dev
```

You should see:

```
Backend running on http://localhost:5000
MongoDB Atlas connected
```

(The message says "Atlas" even if you use local MongoDB. It is only text.)

## 6. Check that it works

Open http://localhost:5000/api/auth/login in a browser. You will see `Cannot GET /api/auth/login`. That is fine. It means the server is running (that URL only accepts POST). The backend has no home page.

For a real check, see [testing.md](../testing.md).

## Stopping

Press `Ctrl + C` in the terminal.

Next: [API](api.md)
