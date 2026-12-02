# Extension: Install

You do not need `npm` for the extension. You load the folder directly into the browser. This is called "unpacked" or "developer mode".

You need **Chrome, Edge or Brave version 111 or newer**. Older versions cannot run the page scripts the extension needs. Check under `chrome://settings/help`.

The privacy report works without the backend. The backend is only needed for Save to dashboard, Sync, and Find grievance contact ([backend setup](../backend/setup.md)).

## Chrome

1. Type `chrome://extensions` in the address bar and press Enter.
2. If an older CMAP ("Cookie CMP Dashboard v2") is there, click **Remove** on it first.
3. Turn on **Developer mode** (switch at the top right).
4. Click **Load unpacked**.
5. Choose the `cmap/extension` folder (the one that contains `manifest.json`).
6. **CMAP - Privacy Report (DPDP)** appears in the list. There should be no red **Errors** button.
7. Click the puzzle-piece icon in the toolbar and pin it.

## Edge

Same steps, but open `edge://extensions` and turn on **Developer mode** on the left side.

## Brave

Same steps, but open `brave://extensions`.

## Opera, Vivaldi and other Chromium browsers

Same idea: open the extensions page, turn on developer mode, load unpacked. Not tested.

## Firefox and Safari

Not supported. The extension uses a Chrome-style service worker and page scripts that Firefox handles differently, and Safari needs a different packaging process.

## After you change the code

Go back to the extensions page and click the reload (circular arrow) button on the extension card. Then **reload the website tab** you want to test, and reopen the popup. A tab that was already open before the reload has no watching scripts until you reload it.

## Changing the backend and dashboard addresses

No code edit is needed any more.

1. Open the popup and click the **Account** tab.
2. Open **Server addresses**.
3. Type the backend address (keep `/api` at the end, for example `http://localhost:5000/api`) and the dashboard address (for example `http://localhost:5173`).
4. Click **Save addresses**.

The defaults are `http://localhost:5000/api` and `http://localhost:5173`. The dashboard has its own copy of the backend address in `dashboard/src/api/client.js` (see [dashboard setup](../dashboard/setup.md#changing-the-backend-address)).

If you want the backend to accept **only** your extension, copy the extension's ID from `chrome://extensions` into `EXTENSION_ID` in `backend/.env` and restart the backend.

## Removing it

On the extensions page, click **Remove** on the extension card.

## It does not appear / errors on load

See [troubleshooting](../troubleshooting.md#extension).

Next: [Usage](usage.md)
