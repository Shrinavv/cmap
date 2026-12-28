# Backend: Database

CMAP uses MongoDB through Mongoose. There are five collections. MongoDB makes them by itself the first time data is saved. You do not need to create anything by hand.

Mongoose makes the collection names by turning the model name to lower case and plural: `User` becomes `users`, `Cookie` becomes `cookies`, `Consent` becomes `consents`, `Grievance` becomes `grievances`, `SiteReport` becomes `sitereports`.

MongoDB also adds `_id` (a unique id) to each item. It is not repeated below.

## User (`models/User.js`)

| Field | Type | Notes |
|---|---|---|
| `name` | text | Default is empty. |
| `email` | text | Required. Must be unique. Stored in lower case. |
| `password` | text | Required. Stored as a bcrypt hash. |
| `role` | `user` or `admin` | Default `user`. Change it with `node scripts/makeAdmin.js`. |
| `createdAt` | date | Set when the account is made. |

## Cookie (`models/Cookie.js`)

The synced cookie list. **No values are stored.**

| Field | Type | Notes |
|---|---|---|
| `userId` | link to User | Required. Who owns this cookie. |
| `domain` | text | For example `.google.com`. |
| `name` | text | Cookie name. |
| `purpose` | text | What the extension classified it as (`analytics`, `advertising`, `essential`, ...). |
| `company` | text | The company the extension recognised, or empty. |
| `expirationDate` | text | A date as text, or `Session`. |
| `secure` | true / false | |
| `httpOnly` | true / false | |
| `sameSite` | text | |
| `syncedAt` | date | When it was saved. |

Every sync deletes all of that user's old cookies, then saves the new list.

> Older versions also stored a `value` field. Rows saved by an older version may still contain it. They are harmless but you can wipe them (see "Starting fresh").

## SiteReport (`models/SiteReport.js`)

One saved privacy report: what the extension saw on one website at one moment. Summary only.

| Field | Type | Notes |
|---|---|---|
| `userId` | link to User | Required. Who saved it. |
| `domain` | text | Required. For example `example.com`. |
| `url` | text | The origin only, such as `https://www.example.com`. No path, no query. |
| `score` | number 0-100 | |
| `grade` | `A` to `E` | |
| `dataCategories` | list of text | Labels such as "Email address". |
| `thirdParties` | list | Each: `host`, `company`, `purpose`, `requests`, `consentExpected`, `beforeConsent`. |
| `checks` | list | Each: `id`, `status`, `title`, `section`. |
| `cookieStats` | object | `total`, `tracking`, `beforeConsent` (counts). |
| `consentAction` | `''`, `accept`, `reject` | What the user clicked on the banner, if anything. |
| `bannerSeen` | true / false | |
| `createdAt` | date | |

Not stored: cookie values, page content, what you typed, the full address you visited.

## Consent (`models/Consent.js`)

| Field | Type | Notes |
|---|---|---|
| `userId` | link to User | Required. |
| `domain` | text | The website, for example `mckinsey.com`. One row per user + website (a unique index). |
| `action` | `accept`, `reject`, `withdrawn` | What the person did last. |
| `source` | `extension`, `manual` | Where it came from. Default `extension`. |
| `history` | list | Last 20 changes, each `{ action, at }`. |
| `consentGiven` | true / false | `accept` = true. `reject` and `withdrawn` = false. |
| `withdrawnAt` | date | Set when withdrawn. |
| `timestamp` | date | Last time it was saved. |
| `cookieId`, `consentType` | old fields | Only on old rows from before per-website records. They have no `domain`. |

If you ever see an index error about `userId_1_domain_1` in the backend logs, the collection had duplicates. Clear it with `db.consents.deleteMany({})` and restart.

## Grievance (`models/Grievance.js`)

| Field | Type | Notes |
|---|---|---|
| `userId` | link to User | Required. Who filed it. |
| `domain` | text | Required. The website complained about. |
| `subject` | text | Required. |
| `description` | text | Required. |
| `status` | `notified`, `resolved`, `rejected` | Default `notified`. |
| `fiduciaryReply` | text | The website's reply, typed in by the admin. Default empty. |
| `repliedAt` | date | Time the last reply was saved. |
| `createdAt` | date | |

## Looking at the data

- **Atlas:** open your cluster, click **Browse Collections**.
- **Local:** use MongoDB Compass (free app from MongoDB). Connect to `mongodb://127.0.0.1:27017` and open the `cmap` database.
- **Terminal:** `mongosh "mongodb://127.0.0.1:27017/cmap"`, then `db.sitereports.find().pretty()`.

## Starting fresh

To empty the data but keep the database, in `mongosh`:

```js
db.cookies.deleteMany({})
db.grievances.deleteMany({})
db.users.deleteMany({})
db.consents.deleteMany({})
db.sitereports.deleteMany({})
```

Or delete the whole `cmap` database in Atlas or Compass. It is made again on the next save. After this, log out in the dashboard and the extension, and register again.

Next: [Grievance email](grievance-email.md)

