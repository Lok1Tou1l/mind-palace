# Building Writer's Mind Palace as a Desktop App (Tauri v2)

This repository includes a Tauri v2 scaffold under `src-tauri/` configured to bundle the Vite build (`dist/`) into a native macOS, Windows, or Linux desktop app.

## Prerequisites
- **Node.js** 18+
- **Rust** (`rustup` / `cargo`) — https://www.rust-lang.org/tools/install
- **OS build dependencies** — follow the Tauri v2 prerequisites for your OS: https://v2.tauri.app/start/prerequisites/

## 1. Install Dependencies
```bash
npm install
```

## 2. Generate Platform App Icons
Tauri bundles require `.ico`, `.icns`, and PNG icons generated from `src-tauri/icons/icon.svg`:
```bash
npx tauri icon src-tauri/icons/icon.svg
```

## 3. Run Desktop Dev Mode
```bash
npm run tauri:dev
```

## 4. Build Native Installers
```bash
npm run tauri:build
```
Built installers appear in `src-tauri/target/release/bundle/`.

## Notes on Offline Storage & Google Drive Auto-Backup
- **Work offline** uses local IndexedDB storage directly inside the desktop app with no internet required, persisting books, notes, and uploaded images across restarts.

### Option 1 (Recommended, Zero Keys): Synced Backup Folder
1. Open **Backups** (or **Settings → Synchronization**) inside Writer's Mind Palace.
2. Click **Choose backup folder** and pick a folder inside your **Google Drive for Desktop**, **OneDrive**, **Dropbox**, **iCloud Drive**, or any local folder.
3. Every change automatically writes an atomic `.wmp.json` backup file for that book—your OS sync client uploads it to Google Drive in the background with **zero API keys, zero OAuth setup, and zero expired sessions**.

### Option 2 (Optional): Direct Google Drive API (Loopback OAuth)
- Tauri WebViews block pop-ups (`auth/popup-blocked`) and Google restricts sign-in inside embedded WebViews. If you prefer direct Drive API backups instead of a synced folder, the desktop app supports system-browser loopback OAuth (`src-tauri/src/oauth.rs`) with PKCE S256:
  1. In **Google Cloud Console → APIs & Services → Credentials**, create an **OAuth 2.0 Client ID** with application type **Desktop app** (with the Google Drive API enabled).
  2. Set the public client ID when running/building Tauri:
     ```bash
     # macOS / Linux
     export VITE_GOOGLE_DESKTOP_CLIENT_ID="your-desktop-client-id.apps.googleusercontent.com"
     export GOOGLE_DESKTOP_CLIENT_SECRET="your-desktop-client-secret" # only if required by your client
     npm run tauri:dev
     ```
     ```powershell
     # Windows PowerShell
     $env:VITE_GOOGLE_DESKTOP_CLIENT_ID="your-desktop-client-id.apps.googleusercontent.com"
     $env:GOOGLE_DESKTOP_CLIENT_SECRET="your-desktop-client-secret"
     npm run tauri:dev
     ```
  3. On desktop, the Drive access token is kept strictly in memory and never written to disk or `localStorage`. Reconnect once per app session to resume direct API backups.
