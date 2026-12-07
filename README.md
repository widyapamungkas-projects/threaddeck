<p align="center">
  <img src="build/icon.png" alt="ThreadDeck icon" width="120">
</p>

<h1 align="center">ThreadDeck</h1>

<p align="center">
  <a href="https://github.com/widyapamungkas-projects/threaddeck/actions/workflows/build.yml"><img src="https://github.com/widyapamungkas-projects/threaddeck/actions/workflows/build.yml/badge.svg" alt="Build Windows portable"></a>
  <img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT">
  <img src="https://img.shields.io/badge/platform-Windows-lightgrey.svg" alt="Platform: Windows">
  <img src="https://img.shields.io/badge/UI-English%20%7C%20Bahasa%20Indonesia-informational.svg" alt="UI languages">
</p>

A TweetDeck-style desktop app for [Threads](https://www.threads.com): browse **multiple accounts side by side** in a single window, each one fully isolated with its own login session.

The interface is available in **English** and **Bahasa Indonesia**.

> **Unofficial project.** ThreadDeck is not affiliated with, endorsed by, or sponsored by Meta, Instagram, or Threads.

<p align="center">
  <img src="docs/screenshot.jpg" alt="ThreadDeck screenshot" width="900">
</p>

## Why?

The Threads API does not expose feeds or "For you", and Threads refuses to load inside an `<iframe>` (via `X-Frame-Options` / CSP `frame-ancestors`), so a plain web page cannot show several accounts at once. ThreadDeck uses Electron instead: every column is a real Chromium view with its own persistent session, so you can stay logged in to as many accounts as you like and scroll their feeds together.

## Features

- Multiple Threads accounts in one window, laid out as equal-width columns with clear dividers
- Fully isolated sessions per column (cookies, storage and cache are never shared)
- Sessions persist between launches, so you log in once per account
- A **navigation bar above every column**: back, forward, home, reload, and scroll to top
- Rename columns (double-click the name), add or remove accounts at any time
- Global zoom control for denser or more comfortable reading
- English and Bahasa Indonesia interface (follows your system language on first launch, switchable any time)
- Portable build: data is stored next to the `.exe`, so the folder can live on a USB drive
- Links to non-Meta sites open in your default browser

## Download

Grab the latest `ThreadDeck-x.y.z-portable.exe` from the [Releases](https://github.com/widyapamungkas-projects/threaddeck/releases) page. No installation needed, just run it.

Windows SmartScreen may show an "unknown publisher" warning because the app is not code-signed. Click **More info → Run anyway**. See [Verify your download](#verify-your-download) if you want to be sure the file is genuine.

## Usage

1. Launch the app. Two columns ("Account 1" and "Account 2") are created on first run.
2. Log in to a different account in each column. Sessions are saved automatically.
3. Use the bars:

**Top bar (whole window)**

| Control | What it does |
| --- | --- |
| **+ Add account** | Type a name and press Enter to add a new column |
| **− / +** | Zoom all columns out or in |
| **ID / EN** | Switch the interface language |

**Bar above each column**

| Control | What it does |
| --- | --- |
| **←  →** | Go back / forward in that column |
| **⌂** | Return to the Threads home page |
| **⟳** | Reload (spins while the page is loading) |
| **⤒** | Smooth-scroll the feed back to the top |
| **Name** | Double-click to rename the column |
| **×** | Click once, then click **Sure?** to remove the column and delete its saved login session |

### Where is my data stored?

| Build | Location |
| --- | --- |
| Portable `.exe` | `ThreadsDeckData/` next to the executable |
| Running from source (`npm start`) | Electron's default `userData` folder (e.g. `%APPDATA%\threaddeck`) |

> ⚠️ The data folder contains the **login cookies of your accounts**. Never share, upload, or commit it. It is already listed in `.gitignore`.

## Run from source

Requires [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone https://github.com/widyapamungkas-projects/threaddeck.git
cd threaddeck
npm install
npm start
```

## Build the portable `.exe`

### Option A: Build locally (Windows)

```bash
npm install
npm run build
```

The output is `dist/ThreadDeck-<version>-portable.exe`.

For faster startup, build an unpacked folder instead (the portable `.exe` extracts itself to a temp folder on every launch):

```bash
npm run build:dir
```

The result is in `dist/win-unpacked/`.

### Option B: Build with GitHub Actions (recommended)

The workflow in [`.github/workflows/build.yml`](.github/workflows/build.yml) builds the app on a clean GitHub-hosted Windows machine, so anyone can verify that the published `.exe` comes from the code in this repository.

**Publish a release (automatic):**

```bash
git tag v0.2.0
git push origin v0.2.0
```

Pushing a tag that starts with `v` triggers the build. When it finishes, the `.exe` and a `SHA256SUMS.txt` file are attached to a new GitHub Release automatically.

**Run a test build (manual):**

1. Open the repository's **Actions** tab.
2. Select **Build Windows portable** and click **Run workflow**.
3. When the run is complete, download the `ThreadDeck-portable` artifact from the run summary page.

> Tip: run `npm install` once locally and commit the generated `package-lock.json`. The workflow then uses `npm ci` for reproducible builds.

### Custom icon

The app icon lives in [`build/`](build): `icon.ico` (multi-size, used for the `.exe`) and `icon.png` (used for the window). Replace both to change it.

## Verify your download

Each release includes a `SHA256SUMS.txt`. Compare it with the hash of the file you downloaded.

PowerShell:

```powershell
Get-FileHash .\ThreadDeck-0.2.0-portable.exe -Algorithm SHA256
```

The hash must match the one listed in `SHA256SUMS.txt`. You can also read the whole source (it is only a few small files) or build the app yourself with the steps above.

### VirusTotal

You can paste the SHA-256 of any release into [VirusTotal](https://www.virustotal.com) to see how security vendors rate that exact file.

- Scan report for the initial `v0.1.0` build: [VirusTotal](https://www.virustotal.com/gui/file/1fb822eba94a993894935f1204b83b74e2a2afd3f8083807a3a41ce7ab8a92b9)

Scan results apply only to the exact file that was scanned, so every new release has its own report. Unsigned Electron apps occasionally trigger a false positive from one or two engines; if you are unsure, build from source.

## Privacy and security

- No servers, no analytics, no telemetry. The app only loads Threads and the Meta login domains (`threads.com`, `threads.net`, `instagram.com`, `facebook.com`, `meta.com`).
- Passwords are typed straight into the official Meta login pages. ThreadDeck never reads or stores them.
- Sessions live only on your machine, in the local data folder described above.
- The toolbar runs with `contextIsolation` enabled and exposes a minimal, explicit API through a preload script. The main process only accepts those calls from the toolbar itself.

## Limitations

- ThreadDeck displays the Threads website as a browser would. It does not use the official Threads API, so features that depend on it (such as a custom composer) are not included.
- Sign-in methods that block embedded browsers (for example, some third-party providers) may not work. Use your Instagram username and password or a one-time code.
- Passkey and security-key prompts from Windows may appear on the Meta login page. You can cancel them and sign in with a password instead.
- Each column is a separate Chromium renderer, so memory use grows with the number of accounts (roughly 150–300 MB each).

## Responsible use

Use ThreadDeck only with accounts you own or are authorized to manage. Please do not add scripts that scrape, auto-like, auto-follow, or otherwise automate activity: that violates the platform's terms and can get accounts restricted. Using many accounts from one IP address may also trigger extra verification.

## Project structure

```
threaddeck/
├── main.js        # Window, columns (WebContentsView + session partitions), layout, navigation, IPC
├── preload.js     # Secure bridge between the toolbar and the main process
├── toolbar.html   # Top bar, per-column navigation bars, ID/EN translations
├── build/         # App icon (icon.ico, icon.png)
├── package.json   # Scripts and electron-builder configuration
└── .github/workflows/build.yml   # CI build and release
```

## Virus Total##
https://www.virustotal.com/gui/file/1fb822eba94a993894935f1204b83b74e2a2afd3f8083807a3a41ce7ab8a92b9?nocache=1


## Roadmap

- [ ] Drag to resize columns
- [ ] Drag to reorder columns
- [ ] Optional CSS to hide the Threads sidebar in narrow columns
- [ ] Per-column zoom

## Contributing

Issues and pull requests are welcome. Please keep the project's scope in mind: a lightweight, read-first multi-account viewer. New interface languages only need a new block in the `I18N` object in `toolbar.html`.

## License

[MIT](LICENSE)
