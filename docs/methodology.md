# Methodology: how the findings are made

This page explains, in plain words, how CMAP arrives at what it shows, how sure it can be, and where it can be wrong. Read it before you quote a report to anyone.

## What a finding is (and is not)

A finding is an **observation made by your browser during one visit** to one page. It is **not** a legal finding, not proof, and not a statement that a website broke the law.

That is why the screens say **OK / Check / Concern** and not Pass / Fail:

| Word on screen | Saved code | Means |
|---|---|---|
| OK | `pass` | Nothing worrying was observed. |
| Check | `warn` | Something is missing or unclear. It may be on another page. |
| Concern | `fail` | Something worth a closer look was observed. It is not a verdict. |
| Info / N/A / Unknown | `info` / `na` / `unknown` | Context only. No effect on the score. |

The saved codes (`pass`, `warn`, `fail`) did not change, so old saved reports still work.

## What the extension watches

- Requests the page makes to other websites (using the browser's `webRequest` events).
- Cookies the browser holds (names, domains, flags, expiry, never values).
- The page itself: forms and field types, links, cookie banner buttons, `localStorage` keys.
- A few browser features the page calls (location, camera, clipboard, canvas reads).

Everything is worked out inside your browser. See [how it works](extension/how-it-works.md).

## Evidence: what backs each finding

Each finding that can be backed with numbers shows them under **Details**:

- **When:** how many seconds after the page started the first request to that service was seen (for example "first request 0.4 s after page start").
- **How many:** how many requests were seen.
- **Before or after your choice:** compared with the moment of your first click on the cookie banner. If you never clicked, every tracking request counts as "before any choice".
- **Cookies:** whether the cookie was created during this visit, and whether it was set before your choice.

If a page was already open when the extension started, the timing is not exact. The report says so ("reload the page").

## How sure is each classification?

There are two kinds of "this is a tracker":

1. **Known host.** The request went to a host on the built-in tracker list (about 115 hosts). We saw the request happen, so this is **observed**. The list is small and hand-written, so many real trackers are missed (shown as "Unclassified third party").
2. **Name only (a guess).** A cookie called, for example, `_ga` or `tracking_id` is matched to a purpose by its name. The name alone does not prove what the cookie does.

**Rule:** a cookie classified by its name only is **never used for a Concern and never changes the score**. It is listed as "Possible ... (not confirmed)" in Details, shown as "(guess)" in the cookie table, and counted separately as "only a guess from their name". Cookies from well-known exact names (for example `_ga`) are treated as classified.

## How the score is made

```
score = 100 - 18 for every Concern - 7 for every Check      (never below 0)
```

It is a quick summary of how many things were observed, nothing more. A and E are not legal ratings. The grade bands are in [dpdp-checks.md](extension/dpdp-checks.md#score-and-grade).

## Known ways it can be wrong

| Situation | What happens | What to do |
|---|---|---|
| The tracker is not on the list | Missed, or shown as unclassified | Read the Third parties table yourself. |
| A host on the list is used for something harmless | Shown as tracking-type | Check the purpose column. |
| The cookie banner is inside an iframe or shadow DOM | "No banner found" and a Concern | Look at the page by eye before trusting it. |
| The privacy link is on another page | "Check" for a missing notice | Open the site's footer yourself. |
| Page was open before the extension started | Timing may be off | Reload and rescan. |
| Page opened less than 8 seconds ago | Late trackers not yet seen | Wait and press Rescan. |
| A site asks for consent only for some regions | You may see tracking that a site considers lawful in your case | The report cannot know the site's legal basis. |
| Server-side processing | Not visible at all | Cannot be checked from a browser. |

## What it can never see

What the website's servers do with your data, who they share it with later, and what the privacy policy actually promises (the policy text is not read).

## Law references

The section numbers (s.5, s.6, s.8, s.9, s.11-13) are a plain-language mapping made by the author, not legal advice. Have a lawyer check them before using CMAP's output as compliance advice. The core notice and consent duties apply from about May 2027.

## If you disagree with a finding

Open an issue (see the feedback template in `.github/ISSUE_TEMPLATE`). Say the website, what you saw, and what the report said. Wrong findings are bugs.
