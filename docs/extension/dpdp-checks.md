# Extension: DPDP checks, score and grade

The report runs up to twelve checks. Each one is tied to a part of the Digital Personal Data Protection Act, 2023 (the "DPDP Act"). This page lists them all.

> **Read this first.** The DPDP Rules were notified on 14 November 2025. The main notice and consent duties for companies apply about 18 months later, around **May 2027**. Until then the report is a **readiness indicator**, not a legal finding. It only sees what a browser can see. A "Concern" (saved as `fail`) means "worth a closer look", not "this website broke the law". Cookies classified only by their name are never used for a Concern. See [methodology](../methodology.md). Have the section mapping checked by a lawyer or your guide before presenting it as compliance advice.

## Status symbols

| Symbol | Status | Meaning |
|---|---|---|
| ✅ | pass (**OK**) | Looks fine. |
| ⚠️ | warn (**Check**) | Missing or unclear. May be a real gap, or the thing may be on another page. |
| ❌ | fail (**Concern**) | Something concerning was **observed**. |
| ℹ️ | info | Worth knowing. Does not change the score. |
| ➖ | na | Not relevant on this page. Does not change the score. |
| ❔ | unknown | The page could not be read yet. Does not change the score. |

## The checks

| Check | Law reference | Pass when | Warn / fail when |
|---|---|---|---|
| **Privacy notice** | s.5 (notice) | A privacy policy link is on the page. (The text of the policy is not judged.) | Warn: data is collected but no privacy link found on this page. |
| **Consent before tracking** | s.6 (consent) | No tracking-type services were seen, or they only started after you made a choice. | Fail: trackers were contacted before any choice, no banner was found, or tracking continued after you rejected. |
| **A real choice** | s.6(1) (free, specific, unambiguous consent) | The banner offers a reject option as well as accept. | Warn: accept is one click but no reject on the first screen. Fail: trackers are active but there is no banner at all. |
| **Withdrawing consent** | s.6(4) (withdraw as easily as given) | A "cookie settings" or "withdraw consent" link or button is present. | Warn: none found. |
| **Contact and grievance** | s.8(9)-(10), s.13 | A grievance / DPO link, or a DPO / grievance email on the page. | Warn: none on this page. Use "Find grievance contact" to search the whole site. |
| **Your rights** | s.11-12 (access, correction, erasure) | A link about your data rights (access, delete my data, privacy centre). | Warn: none found. |
| **Children** | s.9 | Not relevant, or a date-of-birth / age field comes with wording about parents, guardians or minors. | Warn: the page asks age or date of birth with no such wording. Children need verifiable parental consent, and tracking or targeting children is barred. |
| **Secure connection** | s.8(5) (reasonable security) | The page and its forms use https. | Fail: personal fields on an http page, or forms that post to http. Warn: page is http but has no personal fields. |
| **Personal data sent to others** | s.6 and s.8(5) | No obvious personal details were sent to outside companies. | Fail: an email address in a request address, personal field names in a request body, or a form posting personal fields to another company. Warn: hashed identifiers (for example a hashed email) sent to ad or analytics companies. |
| **Device access requested** | information only | (info) lists location, camera / microphone, screen capture, clipboard and notification requests. | |
| **Possible device fingerprinting** | s.5-6 (hidden tracking) | Not shown unless seen. | Warn: the page reads back small canvas images. This can also be harmless. |
| **Third parties contacted** | information only | (info) how many outside services, how many tracking-type, how many unclassified. | |

## Which services "need consent"

The extension treats these purposes as normally needing your consent: **analytics, advertising and profiling, session recording, and social media / embedded media**. These do **not** count as needing consent: essential, security, payments, preferences, support chat, error monitoring, tag managers, fonts and CDNs, and your own consent-choice cookie. This is a simplification, because the real answer depends on the website's purpose and legal basis.

## Score and grade

```
score = 100 - 18 for every Concern (fail) - 7 for every Check (warn)      (never below 0)
```

| Score | Grade |
|---|---|
| 85 to 100 | A |
| 70 to 84 | B |
| 50 to 69 | C |
| 30 to 49 | D |
| 0 to 29 | E |

Pass, info, na and unknown never change the score. A clean page that contacts no outside services and has a privacy link gets an **A**.

## What the report does not see

- What the website's own servers do with your data.
- What the privacy policy actually says.
- Banners hidden in shadow DOM or in iframes (some consent tools).
- Data you type, which the extension never reads.
- Whether a request really contains personal data when it is encrypted or built in a way the extension cannot read (only form data, small JSON and form-encoded bodies are inspected, and only the field **names**).

## About "high risk" data

Labels like Aadhaar, health or payment details are marked high risk in the chips. That is this tool's own ranking of harm if misused. **The DPDP Act has no separate "sensitive personal data" class.**

Next: [Install](install.md)

