# Backend: Database

CMAP uses MongoDB through Mongoose. There are four collections. MongoDB makes them by itself the first time data is saved. You do not need to create anything by hand.

MongoDB also adds `_id` (a unique id) to each item. It is not repeated below.

## User (`models/User.js`)

| Field | Type | Notes |
|---|---|---|
| `name` | text | Default is empty. |
| `email` | text | Required. Must be unique. |
| `password` | text | Required. Stored as a bcrypt hash. |
| `role` | `user` or `admin` | Default `user`. |
| `createdAt` | date | Set when the account is made. |

## Cookie (`models/Cookie.js`)

| Field | Type | Notes |
|---|---|---|
| `userId` | link to User | Required. Who owns this cookie. |
| `domain` | text | For example `.google.com`. |
| `name` | text | Cookie name. |
| `value` | text | Cookie value. The extension cuts it to 100 characters (97 + `...`). |
| `expirationDate` | text | Already turned into readable text by the extension, or `Session`. |
| `secure` | true / false | |
| `httpOnly` | true / false | |
| `sameSite` | text | |
| `syncedAt` | date | When it was saved. |

Every sync deletes all of that user's old cookies, then saves the new list.

## Consent (`models/Consent.js`)

| Field | Type | Notes |
|---|---|---|
| `userId` | link to User | Required. |
| `cookieId` | link to Cookie | Optional. |
| `consentType` | `necessary`, `analytics`, `marketing`, `preferences` | Default `necessary`. |
| `consentGiven` | true / false | Default `true`. |
| `withdrawnAt` | date | Set when withdrawn. |
| `timestamp` | date | Last time it was saved. |

## Grievance (`models/Grievance.js`)

| Field | Type | Notes |
|---|---|---|
| `userId` | link to User | Required. Who filed it. |
| `domain` | text | Required. The website complained about. |
| `subject` | text | Required. |
| `description` | text | Required. |
| `status` | `notified`, `resolved`, `rejected` | Default `notified`. |
| `fiduciaryReply` | text | The website's reply, typed in by the admin. Default empty. |
| `repliedAt` | date | Time of the last admin update. |
| `createdAt` | date | |

## Looking at the data

- **Atlas:** open your cluster, click **Browse Collections**.
- **Local:** use MongoDB Compass (free app from MongoDB). Connect to `mongodb://127.0.0.1:27017` and open the `cmap` database.

## Starting fresh

To wipe everything, delete the `cmap` database in Atlas or Compass. It is made again on the next save.

Next: [Grievance email](grievance-email.md)
