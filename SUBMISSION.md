# Submission — AJAIA Docs (Ajaia AI-Native Assignment)

**Candidate:** Muhammad Ahmed Bilal
**Live product URL:** https://omneix.github.io/ajaia-doc-editor/
**Source:** https://github.com/omneix/ajaia-doc-editor (`index.html` + `test.mjs`)
**Walkthrough video:** _PLACEHOLDER — add video URL before submitting_

## How to review (30 seconds)

Open the live URL (or `index.html`). No sign-up, no install. Use the
**“Acting as”** switcher (top right) to switch between the seeded users:
**Bilal** (owner), **Sara** (editor), **Ahmed** (viewer, read-only).
Run `node test.mjs` for the automated tests (77/77 pass). See `VERIFICATION.md`
for the 30-problem fix/verification table.

## What works end to end

- **Create / rename / edit / duplicate / star / trash-restore** documents;
  16-template gallery (incl. resume, invoice, Urdu templates); folders + tags;
  full-text search; starred/recent/trash views
- **Mobile 390px:** bottom navigation opens Documents and Share/Comments/
  History/AI/Suggest/Outline as drawers; touch toolbar; no clipped title/text
- **Dark/light theme, focus mode, reading mode, page colours, English/Urdu
  RTL interface toggle, voice typing** (Web Speech API, English/اردو)
- **Rich text:** bold, italic, underline, strikethrough, Title, Subtitle,
  H1–H6, quote, 9 font families (incl. Urdu Nastaliq/Naskh), named + point
  sizes (8–48 pt), line spacing 1.0/1.15/1.5/2.0, text colour/highlight
  (explicit Apply buttons — default colour applies unchanged), lists with
  Tab/Shift+Tab nesting to 3 levels, justify alignment, undo/redo, clear
  formatting; toolbar dropdowns always show the caret's current
  block/font/size/spacing, headings convert back to Paragraph, and Enter in
  a heading/quote starts a Paragraph
- **Insert** tables, links (insert/edit), images (upload ≤ 2 MB or URL),
  code blocks, horizontal rules; Markdown shortcuts + typed-URL linkify;
  long URLs wrap; **find & replace** with match count
- **On-device AI assist:** summarize / improve clarity / continue / tone /
  Urdu-English note — local only, no API key, honestly labelled (not a cloud LLM)
- **Autosave + persistence:** everything survives refresh (`localStorage`),
  with visible Saving/Saved state, word count and reading time
- **File upload:** import `.txt` / `.md` / `.html` (≤ 1 MB) and **`.docx`**
  (≤ 5 MB, parsed in-file) into an editable document; export Markdown,
  **real .docx**, Word-compatible .doc, .txt, standalone .html, or PDF
  (print, document only). **Backup/restore** of the acting user's owned documents in one file
- **Sharing:** owner/editor/commenter/viewer roles, grant + change role +
  revoke + ownership transfer (owner-only); viewers cannot comment/resolve,
  commenters cannot edit; “My documents” vs “Shared with me”
- **Three access modes:** Private (owner only, link off) / Only selected
  people (name/email list with per-person role) / Anyone with the link
  (view/comment/edit). Share links encode document + role + mode + people
  list + comments + suggestions in the URL hash and open on another device
- **Sync without cloud:** live same-browser tab sync (BroadcastChannel +
  storage event, real tab count), sync-file export/import for another
  device, and manual-code WebRTC direct device-to-device sync
- **Collaboration surface:** access avatars (not live presence — no
  simulated activity anywhere), quote-anchored comments with threaded
  replies and click-to-flash anchor, 2000-character counter, suggesting
  mode, notifications, activity log (edits/comments/shares/restores/exports),
  cross-tab conflict banner with recovered copies in History
- **Version history:** automatic + manual + named snapshots (author +
  timestamp), simple line diff between versions, restore snapshots current
  state first so nothing is ever lost
- **Outline/intelligence:** auto table of contents, readability score,
  reading/speaking time, word + character count, honest local-storage
  usage meter, document-only print/PDF
- **Quality:** validation + error toasts, empty states, XSS sanitisation of
  imported content, responsive layout, print stylesheet, zero dependencies

## What is incomplete / deliberately scoped out

- **Real accounts / cloud / CRDT co-editing** — this is the local-first
  phase; persistence is per-browser `localStorage` and auth is seeded
  (user switcher), as the brief permits. Backend sync is the roadmap.
  Today: tab sync, share links, sync files and WebRTC peer codes.
  Link access is not account verification — old links keep their copy.
- **`.docx` images/headers/footnotes on import** — text, headings, runs,
  tables, lists and quotes import; embedded media does not. PDF is
  print-to-PDF, not a generated binary.
- **Real-time cursors and @mentions** — need the backend phase. No presence
  is simulated; avatars show access and the open-tab count is real.

## With another 2–4 hours I would build

1. A tiny API + SQLite/Postgres backend (the core logic is already
   storage-agnostic) so sharing works across real devices, with the same
   role rules enforced server-side.
2. @mentions with notifications (comment threads/replies already ship).
3. Richer version diff (word-level) — line diff and duplicate already ship.
4. `.docx` embedded-image import and a generated-PDF path.

## Deliverables in this folder

- `index.html` — the product (open it; that's the whole setup)
- `test.mjs` — automated tests (`node test.mjs`)
- `README.md` — setup, seeded users, features, limits
- `ARCHITECTURE.md` — design decisions and trade-offs
- `AI-WORKFLOW.md` — how AI was used, what was rejected, verification
- `SUBMISSION.md` — this file
- `VERIFICATION.md` — 30-problem fix/verification table

## Design system — “CV Gold”

The interface matches my own CV branding so product, resume and portfolio
read as one identity: dark ink (`#100e0c`/`#131110`) surfaces, cream paper
(`#f5efe0`/`#faf8f3`), and the CV gold gradient (`#d4a017` → `#f0c94a`) for
primary actions and brand moments; the AJAIA company logo (from ajaia.ai, used because Ajaia set this task;
rights remain Ajaia's) on a dark-ink plate with a gold border, beside a
serif wordmark; `'Fraunces', Georgia, serif` headings and document text with
`'Inter', system-ui, sans-serif` UI text; glass panels, grouped toolbar
clusters, access avatars, comments/history cards and a status bar;
micro-interactions with `prefers-reduced-motion` support; visible gold focus
rings and ARIA labelling for accessibility. Trust copy states only verifiable
facts: local-first browser storage, sanitised imports, role-based access, and
no external scripts/styles (user-initiated WebRTC STUN discovery, browser voice recognition (some browsers send audio to their own speech service), and inserted/shared https image URLs excepted). Full tokens and rationale are in README.md.
