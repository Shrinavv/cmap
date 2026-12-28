# Extension: the data files

The tracker list and the cookie list are kept in their own files, apart from the code. This makes them easy to extend: you add one row and nothing else changes.

```
extension/data/
├── trackers.js        known tracker and third-party hosts
└── cookie-rules.js    known cookies, matched by name
```

They are plain scripts (no build step). Each one puts its list on `CMAP.data` in the browser and can also be loaded with `require()` in Node (that is how the tests use them).

## Add a tracker

Open `extension/data/trackers.js` and add a row:

```js
['example-tracker.com', 'Example Co', 'analytics'],
```

- The domain is lowercase, without `www.` and without a path. A row also covers all sub-domains.
- The purpose must be one of: `analytics`, `advertising`, `tag_manager`, `security`, `fonts_cdn`, `social`, `session_recording`, `payment`, `support_chat`, `error_monitoring` and the others named in `PURPOSES` inside `rules.js`.

## Add a cookie

Open `extension/data/cookie-rules.js` and add a row **above** any general row it could be confused with (the first match wins):

```js
[/^_example_id$/, 'analytics', 'Example Co', 'Example: tells visitors apart.'],
```

An optional fifth item limits the row to some domains, for example `/example\./`.

## Check your change

From the project root:

```
npm test
```

`tests/data.test.js` checks that every row has the right shape, that the purpose exists, that no domain is listed twice, and that the data files are loaded before `rules.js` everywhere. Then reload the extension at `chrome://extensions`.

## Why not JSON?

Cookie rows use regular expressions (`/^_ga$/`), which JSON cannot hold, and the extension has no build step to convert them. So the data files are JavaScript files that contain only data.

## The load order

The data files must come **before** `rules.js` in `manifest.json` (content scripts), in the `importScripts(...)` line of `background.js`, and in `popup.html`. If the order is wrong, the browser shows an error and the extension cannot classify anything. The tests check the order.
