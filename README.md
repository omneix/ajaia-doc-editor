# Omneix Docs — Collaborative Document Editor

A lightweight collaborative document editor (inspired by Google Docs, intentionally
not a clone) built for the Ajaia AI-Native Full Stack Developer assignment.
**One self-contained `index.html`** — no build step, no dependencies, no paid
services, works offline. Open the file in any modern browser, or serve the folder
with any static host.

**Live URL:** _to be added at submission time (see SUBMISSION.md)_

## Run it

- Double-click `index.html`, **or**
- `npx serve .` / `python3 -m http.server` in this folder and open the printed URL.

## Run the tests

```bash
node test.mjs
```

14 automated tests cover the pure core logic (permissions, sharing rules,
import/export conversion, sanitisation, version restore, validation). The test
extracts the core script from `index.html`, so it tests the exact code that ships.

## Seeded users (no sign-up needed)

Use the **“Acting as”** switcher (top right) to experience the product from each
person's point of view:

| User | Role in the seeded data |
|---|---|
| Muhammad Ahmed Bilal | Owner of “Welcome to Omneix Docs” + private notes; editor on Sara's roadmap |
| Sara Khan | Editor on the welcome doc; owner of “Product roadmap Q1” |
| Ahmed Raza | Viewer on the welcome doc (read-only experience) |

## Features

**Documents & editing**
- Create (blank / meeting-notes / proposal templates), rename, edit, delete
- Rich text: bold, italic, underline, strikethrough, headings, quote, font size,
  text colour, highlight, bulleted/numbered lists, alignment, clear formatting
- Undo/redo, keyboard shortcuts (Ctrl+S snapshot, Ctrl+K search,
  Ctrl+Shift+N new document, Ctrl+B/I/U)
- Autosave with visible save state; word count + reading time

**File handling**
- Import `.txt`, `.md`, `.html` (max **1 MB** — limit stated in the UI and
  enforced with a clear error) into a new editable document
- Export any document as Markdown; Print / Save as PDF via the print stylesheet

**Sharing & collaboration**
- Owner / editor / viewer roles; only the owner can share, change roles, or revoke
- “My documents” vs “Shared with me” separation; viewers get a true read-only UI
- Presence avatars for everyone with access + simulated collaborator activity
- Comments with resolve/reopen/delete; per-document activity log

**Persistence & history**
- Everything (documents, formatting, shares, comments, versions) persists in
  `localStorage` and survives refresh
- Version snapshots (Ctrl+S) with restore that first snapshots current state,
  so restoring never loses work; history capped at 30 versions

**Quality**
- Search across titles and body text, most-recent-first ordering
- Validation + friendly error toasts (empty title, wrong file type, oversize file,
  sharing without permission…), empty states everywhere
- Imported HTML/Markdown is sanitised (scripts, event handlers and
  `javascript:` URLs are stripped) — covered by tests
- Responsive layout; print stylesheet outputs a clean document

## Known limits (deliberate, see ARCHITECTURE.md)

- Auth is seeded/mocked (user switcher), as the brief allows.
- Persistence is per-browser `localStorage`, not a shared server database — so
  “collaboration” is demonstrated through roles/presence/comments in one browser,
  not real-time multi-device sync.
- `.docx` import is not supported; `.txt/.md/.html` cover the same user need
  without a heavy parser dependency.
