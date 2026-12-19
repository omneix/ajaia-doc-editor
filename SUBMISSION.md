# Submission — Omneix Docs (Ajaia AI-Native Assignment)

**Candidate:** Muhammad Ahmed Bilal
**Live product URL:** _PLACEHOLDER — add deployed link before submitting_
**Source:** `index.html` (single self-contained file) + `test.mjs`
**Walkthrough video:** _PLACEHOLDER — add video URL before submitting_

## How to review (30 seconds)

Open the live URL (or `index.html`). No sign-up, no install. Use the
**“Acting as”** switcher (top right) to switch between the seeded users:
**Bilal** (owner), **Sara** (editor), **Ahmed** (viewer, read-only).
Run `node test.mjs` for the automated tests (14/14 pass).

## What works end to end

- **Create / rename / edit / delete** documents; templates (blank, meeting
  notes, proposal); search; most-recent ordering
- **Rich text:** bold, italic, underline, strikethrough, H1–H3, quote, font
  size, text colour, highlight, bulleted/numbered lists, alignment,
  undo/redo, clear formatting; keyboard shortcuts
- **Autosave + persistence:** everything survives refresh (`localStorage`),
  with visible Saving/Saved state, word count and reading time
- **File upload:** import `.txt` / `.md` / `.html` (≤ 1 MB, limits in UI)
  into an editable document; export Markdown; print / PDF
- **Sharing:** owner/editor/viewer roles, grant + change role + revoke
  (owner-only), “My documents” vs “Shared with me”, true read-only viewer UI
- **Collaboration surface:** presence avatars, simulated collaborator
  activity, comments with resolve/reopen, per-document activity log
- **Version history:** snapshots (Ctrl+S), restore that snapshots current
  state first so nothing is ever lost
- **Quality:** validation + error toasts, empty states, XSS sanitisation of
  imported content, responsive layout, print stylesheet, zero dependencies

## What is incomplete / deliberately scoped out

- **Real multi-device sync** — persistence is per-browser `localStorage`;
  collaboration is demonstrated via roles/presence/comments in one browser.
  Auth is seeded (user switcher), as the brief permits.
- **`.docx` import** — covered by .txt/.md/.html instead (see README).
- **Real-time cursors, @mentions, version diff** — stretch items, skipped to
  protect the core loop.

## With another 2–4 hours I would build

1. A tiny API + SQLite/Postgres backend (the core logic is already
   storage-agnostic) so sharing works across real devices, with the same
   role rules enforced server-side.
2. Comment threads anchored to selected text, with @mentions.
3. Version diff view and one-click duplicate document.
4. `.docx` import via a lazy-loaded parser, keeping the zero-dependency
   default path intact.

## Deliverables in this folder

- `index.html` — the product (open it; that's the whole setup)
- `test.mjs` — automated tests (`node test.mjs`)
- `README.md` — setup, seeded users, features, limits
- `ARCHITECTURE.md` — design decisions and trade-offs
- `AI-WORKFLOW.md` — how AI was used, what was rejected, verification
- `SUBMISSION.md` — this file
