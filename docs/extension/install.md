# Extension: Install

You do not need `npm` for the extension. You load the folder directly into the browser. This is called "unpacked" or "developer mode".

Make sure the backend is running first ([backend setup](../backend/setup.md)).

## Chrome

1. Type `chrome://extensions` in the address bar and press Enter.
2. Turn on **Developer mode** (switch at the top right).
3. Click **Load unpacked**.
4. Choose the `cmap/extension` folder (the one that contains `manifest.json`).
5. The extension **Cookie CMP Dashboard v2** appears in the list.
6. Click the puzzle-piece icon in the toolbar and pin it, then click it to open.

## Edge

Same steps, but open `edge://extensions` and turn on **Developer mode** in the left side.

## Brave

Same steps, but open `brave://extensions`.

## Opera, Vivaldi and other Chromium browsers

Same idea: open the extensions page, turn on developer mode, load unpacked. Not tested.

## Firefox

Not tested. The popup code has a fallback for Firefox, but the project was built and checked for Chromium browsers. If you want to try: open `about:debugging`, click **This Firefox**, then **Load Temporary Add-on**, and pick `extension/manifest.json`.

## Safari

Not supported.

## After you change the code

Go back to the extensions page and click the reload (circular arrow) button on the extension card. Then reopen the popup.

## Changing the backend address

If your backend is not at `http://localhost:5000`, open `extension/auth.js` and change line 2:

```js
const BACKEND_URL = 'http://localhost:5000/api';
```

Keep `/api` at the end. Reload the extension afterwards.

If you point it to a non-`http://localhost` address, you may also want to check that the server allows it. The backend currently accepts any origin.

## Removing it

On the extensions page, click **Remove** on the extension card.

## It does not appear / errors on load

See [troubleshooting](../troubleshooting.md#extension).

Next: [Usage](usage.md)
