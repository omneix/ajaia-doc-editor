# Architecture note — Omneix Docs

## The bet

The brief asks for depth over shallow coverage and a focused partial solution
over an overextended build. So the product slice is: **one polished editor where
the full loop works end to end** — create → write with formatting → import a file
→ share with roles → comment → snapshot/restore → export — with zero setup for
the reviewer. A single self-contained HTML file is the deployment: no install,
no accounts, no paid dependency, works offline, and the live link can never
break because a free-tier backend went to sleep.

## Structure (all inside `index.html`)

1. **Pure core** (`<script id="core">`) — DOM-independent functions:
   permissions (`roleOf/canView/canEdit/canShare`), sharing rules
   (`shareDoc/revokeShare`), search/filter/sort, title & upload validation,
   Markdown ⇄ HTML conversion, HTML sanitisation, word count, version
   snapshot/restore. Because it is pure, `test.mjs` extracts and unit-tests the
   exact shipped code with Node's built-in assert — 14 tests, no framework.
2. **App layer** — state, rendering, and event wiring. One `state` object
   (`users`, `currentUserId`, `selectedId`, `docs[]`) is the single source of
   truth; every mutation ends in `persist()` + a targeted re-render.
3. **Editor surface** — `contenteditable` with `document.execCommand` formatting.
   Deprecated but universally supported, dependency-free, and more than enough
   for this slice; a framework editor (ProseMirror/TipTap) was rejected because
   its bundle/build weight buys nothing the reviewer can see in this timebox.

## Data model

```js
doc = { id, title, html, ownerId, shares: { userId: "viewer"|"editor" },
        created, updated, versions: [{ts,title,html}],
        comments: [{id,authorId,text,ts,resolved}],
        activity: [{ts,text}] }
```

Persisted as one JSON value in `localStorage`. Formatting survives refresh
because the stored value is the sanitised HTML itself. Autosave is debounced
(500 ms) with a visible Saving/Saved indicator.

## Prioritisation decisions (and what was rejected)

- **Roles before real-time.** Correct owner/editor/viewer semantics — including
  a genuinely read-only viewer UI and owner-only share/revoke — demonstrate more
  product judgement than fake live cursors. Presence is shown honestly as
  “with access” avatars plus simulated activity, not pretend sync.
- **Import .txt/.md/.html, not .docx.** Same user need (turn a file into an
  editable doc), a fraction of the risk. Limits (1 MB, types) are stated in the
  UI and enforced in the core, with tests.
- **Restore never destroys.** Restoring a version snapshots the current state
  first — a small decision that prevents the worst data-loss footgun.
- **Sanitise on every boundary** (import, save, render). Imported HTML is
  untrusted input; scripts/handlers/`javascript:` URLs are stripped, and
  Markdown import escapes raw HTML before formatting.
- **No backend, on purpose.** A hosted DB + auth would eat the timebox in
  plumbing and add reviewer friction (sign-up, cold starts). The core logic is
  storage-agnostic: swapping `localStorage` for an API is a contained change
  (see “next 2–4 hours” in SUBMISSION.md).

## Verification

- `node test.mjs` — 14/14 pass (permissions, sharing, conversion, sanitisation,
  validation, versioning, no-external-dependency assertions).
- Both script blocks syntax-checked; zero external URLs in the file.
- Manual flow check: switch users → owned/shared lists, viewer read-only,
  share/revoke, import, snapshot/restore, comment/resolve, export, refresh
  persistence.
