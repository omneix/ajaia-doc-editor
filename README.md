# AJAIA Docs — Local-First Document Editor

A lightweight local-first document editor (inspired by Google Docs, intentionally
not a clone) built for the Ajaia assessment. Documents are stored **only in
this browser** unless you export a backup of your own documents, a sync file, or a share link.
**One self-contained `index.html`** — no build step, no dependencies, no paid
services. Editing an already-open document works without a server; offline *opening* is not claimed (no service worker can register from a single file). Open the file in any modern browser, or serve the folder
with any static host.

**Live URL:** https://omneix.github.io/ajaia-doc-editor/

## Run it

- Double-click `index.html`, **or**
- `npx serve .` / `python3 -m http.server` in this folder and open the printed URL.

## Run the tests

```bash
node test.mjs
```

73 automated tests cover the pure core logic (permissions, sharing rules,
import/export conversion, sanitisation, version restore, validation). The test
extracts the core script from `index.html`, so it tests the exact code that ships.

## Seeded users (no sign-up needed)

Use the **“Acting as”** switcher (top right) to experience the product from each
person's point of view:

| User | Role in the seeded data |
|---|---|
| Muhammad Ahmed Bilal | Owner of “Welcome to AJAIA Docs” + private notes; editor on Sara's roadmap |
| Sara Khan | Editor on the welcome doc; owner of “Product roadmap Q1” |
| Ahmed Raza | Viewer on the welcome doc (read-only experience) |

## Features

**Documents & editing**
- Create from a **16-template gallery** (blank, meeting, proposal, resume,
  invoice, report, letter, lesson, blog, agreement, academic, Urdu letter,
  Urdu meeting notes, project plan, checklist, story), rename, edit, duplicate,
  star, organise into **folders + tags**, move to **trash** and restore
- **Mobile-first layout:** at 390px the document list and Share/Comments/
  History/AI/Suggest/Outline panels are reachable from the bottom navigation
  as drawers, the toolbar scrolls by touch, and title/text wrap without clipping
- **Dark/light theme, focus mode, reading mode, page colours**, and an
  **English/Urdu (RTL) interface toggle** for the main labels
- **Voice typing** via the browser Web Speech API (English / اردو choice;
  support and microphone permission vary by browser — the UI says so)
- Rich text: bold, italic, underline, strikethrough, **Title, Subtitle,
  Heading 1–6**, quote, 9 font families (incl. Noto Nastaliq Urdu / Naskh
  Arabic system stacks), named sizes (Small/Normal/Large/Huge) **plus point
  sizes 8–48 pt**, line spacing (1.0 / 1.15 / 1.5 / 2.0), text colour +
  highlight (explicit Apply buttons, so confirming the picker with the
  unchanged default colour still applies), bulleted/numbered lists with
  **Tab / Shift+Tab nesting up to 3 levels** (level markers/numbering,
  indent/outdent toolbar buttons, empty nested item outdents then exits),
  left/centre/right/**justify** alignment, clear formatting. Toolbar
  dropdowns always show the current block style, font, size and spacing at
  the caret, so a heading can always be converted back to Paragraph;
  pressing Enter at the end/middle of a heading or quote starts a normal
  Paragraph (Google Docs behaviour). Ctrl+A selects only the document and
  rich paste is allowlist-sanitised (formatting kept, scripts/handlers stripped) and plain paste inserts plain text at the cursor
- Insert **tables**, **links** (insert + edit), **images** (upload ≤ 2 MB
  embedded as data URI, or by URL), **code blocks** and **horizontal rules**;
  long URLs wrap inside the page. **Markdown shortcuts** convert as you type
  (`# ` heading, `- ` bullet, `1. ` numbered, `> ` quote, `---` rule,
  `**bold**`, `~~strike~~`, `` `code` ``) and a typed URL + space becomes a link
- **Find & replace** (Ctrl+F / Ctrl+H) with match-case and live match count;
  replacement touches text nodes only, never markup
- **On-device AI writing assist** panel: summarize, improve clarity, continue
  writing, formal/friendly tone, and an Urdu/English note. It runs locally
  (extractive summary + rule-based rewriting) — no external AI API, no key,
  nothing leaves the browser, and it is labelled honestly as such
- Undo/redo, keyboard shortcuts (Ctrl+S snapshot, Ctrl+K search,
  Alt+N new document, Ctrl+B/I/U)
- Autosave with visible save state; word count (formatting-proof) + reading time

**File handling**
- Import `.txt`, `.md`, `.html` (max **1 MB**) and **`.docx`** (max **5 MB**,
  parsed in-file: zip + `word/document.xml`, no library) into a new editable
  document. Markdown import converts links, images, tables, nested lists,
  quotes, code fences and strikethrough
- Export as **Markdown** (faithful: ordered lists, full URLs, tables, nested
  lists, colour/highlight/alignment spans, code fences), **real .docx**
  (Office Open XML built in-file), Word-compatible .doc, **.txt**,
  **standalone .html**, or **PDF** via print (document only, no app metadata)

**Sharing & collaboration**
- Owner / editor / **commenter** / viewer roles; only the owner can share,
  change roles, revoke, or transfer ownership. Viewers cannot edit, comment,
  resolve comments, or suggest; commenters can comment/suggest but not edit
- **Three clear access modes** (Google-Docs-style): **Private** (owner only,
  link off, existing access cleared), **Only selected people** (name/email
  list, each Owner/Editor/Commenter/Viewer, revoke per person), and
  **Anyone with the link** (view/comment/edit role for link holders)
- “My documents” vs “Shared with me” separation; viewers get a true read-only UI
- **Share links:** the document, role, access mode, allowed-people list,
  comments and suggestions travel encoded in the URL hash; opening the link
  on another device imports it under “Shared with me” with the encoded role.
  Selected-people links ask the opener to claim their listed email.
  **Honest note:** without a server this is link-based access, not account
  verification — anyone holding an old link keeps that copy, so treat links
  like keys (stated in the UI too)
- Access avatars show who has access — **not live presence**. There is no
  simulated viewing activity; the only live presence is the real open-tab
  count. Revoking access removes the person from access/presence instantly
- Comments anchored to the selected quote (click the quote to scroll/flash
  the anchor), **threaded replies**, resolve/reopen/delete, and a visible
  **2000-character counter/limit** (no silent truncation)
- **Suggesting mode:** propose a replacement for selected text; owner/editor
  accepts (applied to the document) or rejects
- Per-document **activity log** recording edits, comments, shares, restores,
  suggestions and exports
- **Sync without cloud:** same-browser tabs sync live via BroadcastChannel +
  the storage event with a real open-tab count; a **sync file**
  export/import carries documents to another device (newer copy wins);
  and a **manual WebRTC peer code** flow connects two devices directly
  (offer/answer codes copied by hand; a public STUN server only helps the
  devices find each other, documents travel device-to-device; strict
  networks may still block it — the sync file is the fallback)

**Persistence & history**
- Everything (documents, formatting, shares, comments, versions) persists in
  `localStorage` and survives refresh
- **Automatic version snapshots** while writing (every ~25 edits or 2 minutes
  of changes) plus manual and **named** snapshots with author + timestamp;
  a simple **added/removed-line diff** between any two versions; restore first
  snapshots current state, so restoring never loses work; capped at 30
- **Outline tab:** table of contents auto-built from headings, readability
  score (Flesch estimate), reading + speaking time
- Honest **local-storage usage meter** (this browser only, ~5 MB typical quota)
- Print/PDF output is **document only** (no app metadata, headers or status lines)
- **Backup / restore:** one JSON file with the documents the **acting user owns**
  (other people's documents in the same browser are never included), their
  comments, shares, snapshots and settings; restore replaces browser state
  after a warning confirmation. **Cross-tab conflicts** show a banner and keep this tab's
  version in History as a recovered copy — never a silent overwrite
- **Notifications** (shares/comments/replies/suggestions/revokes/conflicts,
  unread count) and a **Settings** surface (spellcheck toggle, theme);
  inline PWA manifest, with an honest note that a service worker cannot be
  registered from a single file so offline opening is not claimed

**Quality**
- Search across titles and body text, most-recent-first ordering
- Validation + friendly error toasts (empty title, wrong file type, oversize file,
  sharing without permission…), empty states everywhere
- Imported HTML/Markdown is sanitised (scripts, event handlers and
  `javascript:` URLs are stripped) — covered by tests
- Responsive layout; print stylesheet outputs a clean document

## Known limits (deliberate, see ARCHITECTURE.md)

- Auth is seeded/mocked (user switcher), as the brief allows.
- This is a **local-first phase**: persistence is per-browser `localStorage`,
  not a shared server database. Real accounts, cloud sync and CRDT real-time
  co-editing need a backend and are the roadmap, not a claim. What works
  today without a server: live same-browser tab sync, hash-encoded share
  links, sync-file export/import, and manual-code WebRTC device-to-device
  sync. Very large documents make very long links, and clearing browser
  data deletes local documents — export a **backup of your own documents** to keep them.
- Link-based access is **not account verification** (see Sharing above);
  an “owner” entry on the selected-people list is capped at editor when
  claimed through a link, because identity cannot be proven without accounts.
- The AI assist is a small **on-device** helper, not a cloud LLM; the Urdu
  mode is a guidance note + English summary, not a full translation.
- `.docx` import covers paragraphs/headings/runs/tables/lists/quotes;
  embedded images, headers/footers and footnotes in an imported .docx are
  not carried over. PDF is print-to-PDF, not a generated PDF binary.

## Design system — “CV Gold”

The editor deliberately matches the candidate's own CV branding, so the
product, the resume and the portfolio read as one identity. Implemented
entirely in the single file (embedded company logo, system font stacks, CSS custom
properties — no external scripts/styles; only user-initiated WebRTC STUN discovery, browser voice recognition (some browsers send audio to their own speech service to transcribe), or an image URL you insert / a shared document contains can touch the network):

- **Brand identity:** the official AJAIA company logo (white wordmark on a
  dark-ink plate with a gold border) beside the AJAIA Docs serif wordmark
  with a gold-gradient “Docs”, and the tagline
  *“Write together · Ship beautifully.”*
- **Logo source:** the AJAIA logo is the company's own header logo from
  [ajaia.ai](https://ajaia.ai), used for this assessment submission because
  Ajaia set the assignment task; it is embedded inline as a base64 data URI
  so the logo needs no network request. All rights in
  the logo remain Ajaia's.
- **Colour scheme (exact CV tokens):** dark ink surfaces (`#100e0c`,
  `#131110`), cream paper (`#f5efe0` text on ink, `#faf8f3` document canvas),
  and the CV gold gradient (`#d4a017` → `#f0c94a`, deep gold `#a87b0f`) for
  primary actions, brand moments and focus rings. No violet/blue theme remains.
- **Typography (CV stacks):** `'Fraunces', Georgia, serif` for the wordmark,
  document title and H1–H3 headings; `'Inter', 'Segoe UI', system-ui, sans-serif`
  for UI text; serif document body on the cream canvas for an editorial,
  printed-paper feel.
- **Layout & accessibility:** glass panels on ink, layered shadows, grouped
  toolbar clusters, access avatars (not live presence), comments/history cards and a status bar;
  micro-interactions with `prefers-reduced-motion` support; visible gold focus
  rings and ARIA labelling.

See `VERIFICATION.md` for the 30-problem fix/verification table (77/77 tests).
