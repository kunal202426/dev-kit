# Dev Kit: developer guide

Dev Kit is an offline desktop reader and checklist for the **Dev Kit Master** playbook. It turns the Markdown files in `../dev-kit-master` into a fast, colorful app with search, per-section progress, and a persistent review status for every checkable item. The Markdown stays untouched and remains the source of truth.

## What it contains

- 12 modules: `SKILL.md` (shown as "Start here") plus `references/01` through `references/11`.
- 438 scenario cards parsed from module 01, including the ones with no fix arrow.
- 118 existing `- [ ]` checklists preserved as interactive items.
- Tables, code blocks with a Copy button, notes, research links, and section contents.
- A status for every checkable item: Todo, Done, N/A, or Gap.
- Progress rings and bars per section, module, and overall.
- Filters for All, Todo, Done, and Gaps, plus a hide-completed switch.
- Global search across modules, scenarios, notes, and checklists.

## Requirements

- Node.js 20 or newer.
- npm 10 or newer.
- The playbook folder must sit next to this app folder:

```
Dev_Kit/
  dev-kit-master/    <- source Markdown, read only
  dev-kit-app/       <- this app
```

The content build reads `../dev-kit-master/**/*.md`. If you move either folder, update the paths described in [Refreshing content](#refreshing-content).

## Install dependencies

```
cd dev-kit-app
npm install
```

## Run in development

```
npm run dev
```

This regenerates `src/generated/content.json` from the Markdown, starts Vite on port 5173, waits for the server, then opens the Electron window with hot reload. Edit any file under `src/` and the window updates. Edit the Markdown, then stop and start the command again (or run `npm run build:content` in a second terminal) to pull in the new text.

If port 5173 is already used, Vite stops with an error instead of silently moving, because Electron and the wait step are pinned to that port.

## Build the app

```
npm run build:renderer
```

Type-checks the project, regenerates the content, and writes the production renderer to `dist/`.

## Build an installer for the current OS

```
npm run dist
```

This runs the renderer build and then `electron-builder`. Output lands in `release/`:

- Windows: NSIS installer (`Dev Kit Setup 1.0.0.exe`).
- macOS: DMG.
- Linux: AppImage.

electron-builder can only produce an installer for the OS you run it on. To ship all three, run the command on each platform or use a CI matrix.

### Unsigned installers

The installers are not code signed.

- **Windows** shows "Windows protected your PC". Choose **More info**, then **Run anyway**.
- **macOS** blocks the first open. Right-click the app, choose **Open**, then confirm, or allow it under **System Settings > Privacy & Security**.
- **Linux** AppImage files need the executable bit: `chmod +x "Dev Kit-1.0.0.AppImage"`.

To remove the warnings, add a code signing certificate to `electron-builder` in `package.json` (`win.certificateFile`, `mac.identity`, and so on). Not configured here on purpose.

## Refreshing content after Markdown edits

The renderer never reads Markdown at runtime. It reads `src/generated/content.json`, which the build script generates.

```
npm run build:content
```

Run that after any Markdown change, then start `npm run dev`, or run `npm run dist` to rebuild the installer. `npm run test` and `npm run build:renderer` also regenerate the content first.

The script covers the format the playbook uses today: frontmatter, headings, scenario bullets, generic bullets, existing task lists, numbered lists, tables, fenced code, bold-label paragraphs, notes, Contents lines, and research links. If a future edit uses a new Markdown shape, add a rule in `scripts/build-content.mjs` and extend `scripts/coverage-test.mjs` so the coverage check keeps failing on dropped lines.

The coverage test asserts that every non-blank source line ends up in the app, so content cannot be silently lost:

```
npm test
```

## Where progress is stored

General progress is written to `progress.json` inside the Electron user data folder:

- Windows: `%APPDATA%\Dev Kit\progress.json`
- macOS: `~/Library/Application Support/Dev Kit/progress.json`
- Linux: `~/.config/Dev Kit/progress.json`

That file is the "General" checklist. Each project added to the app keeps its own marks in `<project>/.agent/devkit.json`, and `projects.json` in the user data folder lists the projects. In a git repository that does not already ignore it, the marks file is added to `.git/info/exclude`.

`scripts/devkit.mjs` reads and writes the same files from the command line (`init`, `find`, `show`, `mark`, `status`, `verdict`, `install-skill`). Run it with no arguments for usage.

Window size and position go to `window-state.json` in the same folder.

Because the file lives outside the install directory, progress survives app updates and reinstallers. Use **File > Export Progress** (or Settings) to save a JSON copy and **File > Import Progress** to restore it on another machine.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Search | `Ctrl/Cmd + F` or `Ctrl/Cmd + K` |
| Increase reading size | `Ctrl/Cmd + =` |
| Decrease reading size | `Ctrl/Cmd + -` |
| Reset reading size | `Ctrl/Cmd + 0` |
| Export progress | `Ctrl/Cmd + Shift + E` |
| Import progress | `Ctrl/Cmd + Shift + I` |

Theme, reading size, and last module are also available from the header and the native menu. The theme follows the system by default.

## Security and offline behavior

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- A strict Content Security Policy is injected at build time. Production allows only local assets.
- No network requests at runtime. No CDN, no remote fonts, no service worker. Fonts are bundled with the app.
- External links open in the default browser, and only `http` and `https` links are allowed.
- Every permission request is denied, and popups are blocked.

## Project layout

```
dev-kit-app/
  electron/            main process and preload bridge
  scripts/             content builder, coverage test, icon generator
  src/
    components/        shared UI pieces
    generated/         content.json produced by the build
    hooks/             scroll, scroll-spy, title helpers
    lib/               content index, progress, search, theme, filters
    pages/             home and module pages
  build/               app icons for electron-builder
  dist/                built renderer (generated)
  release/             installers (generated)
```

## Regenerating icons

```
npm run generate:icons
```

Writes `build/icon.png`, `build/icon.ico`, `build/icon.icns`, and `public/favicon.png` from the procedural logo in `scripts/generate-icons.mjs`.

## Troubleshooting

- **Empty module list**: run `npm run build:content` and check the console. The script reports a clear error if `../dev-kit-master` is missing.
- **Window opens blank in development**: port 5173 was taken by another process. Stop it and rerun `npm run dev`.
- **Installer is stale**: `npm run dist` rebuilds the renderer, but it does not refetch Markdown unless the content step runs, which it does inside `build:renderer`.
- **Progress looks reset**: the app uses the user data folder above, not the app directory. Check that the file still exists and that the app has write access.
