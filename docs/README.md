# CMAP Docs

Start with the [main README](../Readme.md) if you just want to run the project.

These docs are split in three parts, one for each piece of CMAP, plus pages that cover everything together.

## Extension (the browser add-on)

1. [Overview](extension/overview.md) - what it does, files, permissions
2. [How it works](extension/how-it-works.md) - how it sees what a website does
3. [DPDP checks](extension/dpdp-checks.md) - every check, the score and the grade
4. [Install](extension/install.md) - add it to Chrome, Edge or Brave
5. [Usage](extension/usage.md) - every tab and button
6. [Data files](extension/data-files.md) - add a tracker or a cookie

## Backend (the server)

1. [Overview](backend/overview.md) - what it does, folders, how a request flows
2. [Setup](backend/setup.md) - install, `.env`, MongoDB, run
3. [API](backend/api.md) - every URL, what to send, what you get back
4. [Database](backend/database.md) - what is stored
5. [Grievance email](backend/grievance-email.md) - how complaint emails are found and sent

## Dashboard (the website)

1. [Overview](dashboard/overview.md) - what it does, folders
2. [Setup](dashboard/setup.md) - install and run
3. [Pages](dashboard/pages.md) - every page and button

## Everything together

- [Deploy](deploy.md) - put CMAP online for free
- [Testing](testing.md) - automatic tests, and trying the whole project from zero
- [Troubleshooting](troubleshooting.md) - common errors and fixes
- [Methodology](methodology.md) - how findings are made, how sure they are, where they can be wrong
- [Known limits](known-limits.md) - what is missing or unsafe right now

## Words used in these docs

| Word | Meaning |
|---|---|
| Cookie | A small piece of text a website saves in your browser. |
| First party | The website you are on (and its own addresses). |
| Third party | Any other company's server that the page talks to (ads, analytics, fonts, payments). |
| Tracker | A third party used for analytics, advertising, social media or session recording. These normally need your consent. |
| Session recording | A tool that records how you move the mouse, scroll and click. |
| Fingerprinting | Recognising your device from its details (for example how it draws a hidden image) without using cookies. |
| Consent banner | The pop-up asking you to accept or reject cookies. |
| Report | The extension's summary of what one website did in one visit. |
| Grade (A to E) | A rough score for the report. It is a readiness indicator, not a legal ruling. |
| Token | A long text the server gives you after login. You send it back with every request so the server knows it is you. It lasts 7 days. |
| Sync | Copy the list of cookie names from the extension to the server. Cookie values are never copied. |
| Grievance | A complaint you file against a website. |
| DPDP Act | India's Digital Personal Data Protection Act, 2023. A law about personal data. |
| DPDP Rules | The Digital Personal Data Protection Rules, 2025, notified on 14 November 2025. They say how the Act works in practice. |
| Data Fiduciary | The company or person that decides why and how your data is used (the website owner). |
| Data Principal | You, the person the data is about. |
| DPO | Data Protection Officer. The person at a company who handles privacy complaints. |
| Service worker | The extension's background program. The browser starts and stops it as needed. |
| MongoDB | The database. |
| `.env` file | A text file with your private settings (passwords, database address). It is never uploaded to GitHub. |
| Terminal | The text window where you type commands. Command Prompt or PowerShell on Windows, Terminal on macOS and Linux. |

