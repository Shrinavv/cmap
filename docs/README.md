# CMAP Docs

Start with the [main README](../README.md) if you just want to run the project.

These docs are split in three parts, one for each piece of CMAP, plus pages that cover everything together.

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

## Extension (the browser add-on)

1. [Overview](extension/overview.md) - what it does, files
2. [Install](extension/install.md) - add it to Chrome, Edge or Brave
3. [Usage](extension/usage.md) - every button

## Everything together

- [Testing](testing.md) - try the whole project from zero
- [Troubleshooting](troubleshooting.md) - common errors and fixes
- [Known limits](known-limits.md) - what is missing or unsafe right now

## Words used in these docs

| Word | Meaning |
|---|---|
| Cookie | A small piece of text a website saves in your browser. |
| Token | A long text the server gives you after login. You send it back with every request so the server knows it is you. It lasts 7 days. |
| Sync | Copy all cookies from the extension to the server. |
| Grievance | A complaint you file against a website. |
| DPDP Act | India's Digital Personal Data Protection Act, 2023. A law about personal data. |
| DPO | Data Protection Officer. The person at a company who handles privacy complaints. |
| MongoDB | The database. |
| `.env` file | A text file with your private settings (passwords, database address). It is never uploaded to GitHub. |
| Terminal | The text window where you type commands. Command Prompt or PowerShell on Windows, Terminal on macOS and Linux. |
