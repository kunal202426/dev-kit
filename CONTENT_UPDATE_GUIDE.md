# Content Update Guide
## How Markdown Changes Update the App

This guide explains how modifications to the source Markdown in `dev-kit-master` are reflected in the Dev Kit Electron app.

---

## Overview

- **Source folder:** `C:\Users\HP\Desktop\Dev_Kit\dev-kit-master` — **read-only**; never edit, rename, move, or reformat these files.
- **Generated file:** `src/generated/content.json` — auto-generated from source Markdown; do not edit manually.
- **Refresh trigger:** Run `npm run build:content` or `npm run dev` or `npm test` — each regenerates `content.json` from the latest Markdown.

---

## Pipeline

```
dev-kit-master/*.md
      ↓
scripts/build-content.mjs
      ↓
src/generated/content.json
      ↓
React renders the app (content, checklists, scenarios, progress)
```

### Step 1: Edit Source Markdown
- Located at `C:\Users\HP\Desktop\Dev_Kit\dev-kit-master/`
- 12 modules: `SKILL.md`, then `references/01-edge-cases-workflow.md` through `references/11-cs-fundamentals.md`
- Do NOT edit, rename, move, or reformat these files — they are source-of-truth and read-only.

### Step 2: Regenerate `content.json`
Run any of the following (all trigger `scripts/build-content.mjs`):

```bash
# Option A: Refresh content only
npm run build:content

# Option B: Full dev start with auto-refresh
npm run dev

# Option C: Run tests (also refreshes content)
npm test
```

### Step 3: App Reflects Changes
- The next time the app starts (or hot-reloads), it reads the updated `src/generated/content.json`
- Checklists, scenario cards, tables, code blocks, and progress states update accordingly
- No rebuild or restart of Electron needed beyond the fresh start

---

## Content Totals (Verified)

| Metric | Value |
|--------|-------|
| Modules | 11 |
| Checkable items | 1,741 |
| Scenario entries (module 01) | 419 |
| Existing checkboxes | 114 |
| Tables | 2 |
| Code blocks | 9 |

These counts are validated by `npm run test:coverage` which confirms 100% line coverage and that every non-blank source line is represented in `content.json`.

---

## Important Constraints

- **Source untouched:** The `dev-kit-master` folder must remain unchanged. The build script reads `../dev-kit-master` relative to `dev-kit-app`.
- **No manual content.json edits:** Editing `src/generated/content.json` directly will be overwritten on the next `npm run build:content`. Always regenerate from Markdown.
- **CRLF handling:** Module `01` uses CRLF line endings; the parser handles this correctly.
- **Checkbox counts per file** (for reference):
  - `SKILL.md`: 12
  - `03-backend-api.md`: 11
  - `04-database-data.md`: 9
  - `05-frontend-web.md`: 10
  - `06-mobile.md`: 12
  - `08-privacy.md`: 11
  - `10-guardrails.md`: 49
  - Total: 114

---

## Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| App shows stale checklists after Markdown edits | `content.json` not regenerated | Run `npm run build:content` and restart the app |
| `npm test` fails on content counts | Source Markdown modified without running build | Run `npm run build:content` first |
| Search/jump not finding new scenarios | New scenarios not parsed into IDs | Ensure scenario format follows `XX-N` pattern in `01`; run build |
| Progress reset after content refresh | Progress stored in `userData/progress.json` is independent | Progress persists across content refreshes; only resets per-module via UI |

---

## For Other Agents

- **Never edit** `dev-kit-master/` files — they are source-of-truth and read-only.
- **Always run** `npm run build:content` (or `npm test` / `npm run dev`) after modifying source Markdown before testing the app.
- **Content JSON is generated:** `src/generated/content.json` is derived from Markdown; do not hand-edit.
- **One-click launch:** Use `start-devkit.bat` in the `dev-kit-app` folder.
- **Progress persistence:** Stored in `app.getPath('userData')/progress.json`; survives updates/reinstalls.
- **If adding a new module:** Add `references/XX-new-module.md` and update the module list in `scripts/build-content.mjs` if needed.
