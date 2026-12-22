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

## Notes on Offline Storage & Cloud Sync
- **Work offline** uses local IndexedDB storage directly inside the desktop app with no internet required, persisting books, notes, and uploaded images across restarts.
- **Google Sign-In / Firebase sync**: Some desktop webviews restrict OAuth popups. If you use Google Sign-In in production, ensure your Firebase Authorized Domains allow `tauri://localhost` and `http://tauri.localhost`.
