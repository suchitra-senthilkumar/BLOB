# BLOB – Your Personal Desktop Companion

A cute floating desktop mascot for Windows 11. Click it to open a dashboard of your websites and apps.
Built with Tauri 2, React, Vite and SQLite.

## Set it up (nothing installed on your laptop)

1. Create a new **empty** GitHub repo called `blob` (no README).
2. Open it in **Codespaces**: green **Code** button → **Codespaces** → **Create codespace on main**.
3. Drag `BLOB-starter.zip` into the file explorer on the left of the Codespace.
4. In the Codespace terminal:
   ```
   unzip BLOB-starter.zip && cp -r blob/. . && rm -rf blob BLOB-starter.zip
   npm install
   git add .
   git commit -m "BLOB starter"
   git push
   ```

## Get the Windows app

1. On your repo page, open the **Actions** tab. The **Build BLOB for Windows** run starts after every push (about 10–15 min the first time, faster after that).
2. When it shows a green tick, open the run and download **BLOB-windows-installer** at the bottom.
3. On Windows: unzip it and run `BLOB_0.1.0_x64-setup.exe`. The blob appears on your desktop.

If Windows shows "Windows protected your PC", click **More info → Run anyway**. It appears because the app isn't code-signed.

## Work on the dashboard in the browser

In the Codespace terminal:

```
npm run dev
```

Open the preview link for port 5173.
- `/` shows the dashboard
- `/?view=mascot` shows the mascot

In the browser, data is saved in localStorage, and app shortcuts can't launch (websites can).
The real desktop build uses SQLite and launches apps.

Push again whenever you want a new Windows build.

## Using BLOB

- **Click** the blob → opens the dashboard.
- **Drag** the blob → moves it anywhere.
- **Right-click** the blob → Open / Quit.
- Closing the dashboard only hides it. The blob keeps floating.
- ⚙ menu → Back up (saved to Downloads), Restore, Reset to default, Quit.
- Drag cards to reorder them inside a category, or drop them onto a category in the sidebar.
- App shortcuts need the `.exe` path. In File Explorer, right-click the app → **Copy as path**.
  `%LOCALAPPDATA%`-style variables also work.

## Files

| File | What it does |
|---|---|
| `src/Mascot.jsx` | The floating blob (click, drag, moods) |
| `src/Dashboard.jsx` | The shortcut dashboard |
| `src/store.js` | Saving data (SQLite in the app, localStorage in the browser) |
| `src/defaults.js` | Starter shortcuts and categories |
| `src/styles.css` | All styling and blob animations |
| `src-tauri/src/lib.rs` | Rust: launching apps/sites, windows, database setup |
| `src-tauri/tauri.conf.json` | Window settings (transparent, always on top, etc.) |
| `.github/workflows/build-windows.yml` | Cloud build of the Windows installer |
