# TabVault — Smart Bookmark & Tab Manager (Manifest V3)

A 100% local-first Chrome / Edge New Tab visual bookmark and tab workspace built with **Vite, React 18, TypeScript, Tailwind CSS, and Dexie.js (IndexedDB)**.

## Features
- **Minimalist Zen Mode (Default New Tab)**: Opens to a clean full-bleed wallpaper with a centered tabular digital clock (`12h`/`24h` toggle), today's date, and a compact glassmorphic **Open-Meteo Weather** badge (30-minute `localStorage` cache + manual city fallback in Settings). Press `Space`, click the trigger pill, or scroll down to smoothly transition into your Boards; click **Zen** in the top bar or press `Esc` when idle to return.
- **Open Tabs Sidebar (`chrome.tabs`)**: Collapsible live sidebar showing open tabs in your current window. Drag any tab onto a Board, or click **Stash All Tabs** to save and close all open tabs into a new Board.
- **`Ctrl+K` / `Cmd+K` Command Palette**: Keyboard-driven palette to search bookmarks (`Shift+Enter` for Incognito), switch Pages, and run workspace actions.
- **Launch as Tab Group (`chrome.tabs.group` + `chrome.tabGroups.update`)**: Every Board header includes a one-click launcher that opens all links in that Board inside a named, color-matched Chrome Tab Group.
- **Duplicate & Dead-Link Cleaner**: Built into Settings to detect and safely trash duplicate URLs or unreachable/malformed links.
- **PIN-Locked Vault Page (Web Crypto SHA-256)**: Dedicated Vault page (plus per-page Vault toggle) secured with a salted SHA-256 PIN hash stored locally; locked Vault links are hidden from search and Command Palette until unlocked.
- **Pages, Boards, Drag-and-Drop, Quick Save (`Ctrl+Shift+Y`), Smart Search, Privacy Mode, Trash Restore, Chrome Bookmarks Import, JSON Backup & Glassmorphic Themes**.

## Build & Load in Chrome
1. Unzip the archive and open a terminal inside `tabvault-mv3/`.
2. Install dependencies and build:
   ```bash
   npm install
   npm run build
   ```
3. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `dist/`.
