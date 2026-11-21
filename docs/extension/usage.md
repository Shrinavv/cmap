# Extension: Usage

Click the extension icon to open the popup.

## Login screen

You see **Email**, **Password**, **Login** and **Register**.

- **Login:** use an account that already exists (made here or on the dashboard).
- **Register:** makes a new account with the typed email and password. The name is set to `User`. You are logged in right away.
- Errors show in red under the buttons (for example `Invalid credentials` or `User already exists`).
- If the backend is not running you will see `Failed to fetch`.

Your login is kept in the browser. Next time you open the popup you skip this screen until you click Logout.

## Main screen

You see a search box, three buttons and a table.

### Table

One row for each cookie in the browser.

| Column | Meaning |
|---|---|
| Domain | The website. |
| Name | Cookie name. |
| Expiration | When it ends, or `Session` (it ends when the browser closes). |
| Secure | Yes if it only goes over HTTPS. |
| Actions | A **Delete** button. |

### Search box

Type part of a domain or cookie name. Rows that do not match are hidden. Case does not matter.

### Delete (on a row)

Deletes that one cookie from the browser and removes the row. There is no "are you sure".

### Delete All Filtered

Deletes **every row that is visible**, one by one. There is no "are you sure".

> **Danger:** if the search box is empty, every cookie is visible. Clicking this then deletes **all cookies in your browser**. You will be logged out of every website.
>
> To use it safely, type a search word first, check the rows, then click.
>
> The button is greyed out when no rows are visible.

### Sync to Dashboard

Sends all cookies in the browser (not only the filtered ones) to the backend.

- Cookie values longer than 100 characters are cut to 97 characters plus `...`.
- **It replaces what was synced before.** Old synced cookies are deleted on the server first.
- A message pops up: `Cookies synced to your dashboard!` or `Sync failed: ...`.
- Then log in on the dashboard with the same account and reload the cookie page.

### Logout

Removes the saved token. The popup goes back to the login screen.

## What it does not do

- It does not update the list while the popup is open. Close and reopen it.
- It does not delete the copy on the server. Deleting a cookie in the extension only affects the browser. The dashboard keeps the old synced list until you sync again.
- It does not ask before deleting.

Next: [Testing](../testing.md)
