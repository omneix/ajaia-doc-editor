# Architecture note — AJAIA Docs

## The bet

The brief asks for depth over shallow coverage and a focused partial solution
over an overextended build. So the product slice is: **one polished editor where
the full loop works end to end** — create → write with formatting → import a file
→ share with roles → comment → snapshot/restore → export — with zero setup for
the reviewer. A single self-contained HTML file is the deployment: no install,
no accounts, no paid dependency, no external scripts/styles (user-initiated WebRTC STUN discovery, browser voice recognition (some browsers send audio to their own speech service), and inserted/shared https image URLs excepted; offline opening is not claimed), and the live link can never
break because a free-tier backend went to sleep.

## Structure (all inside `index.html`)

1. **Pure core** (`<script id="core">`) — DOM-independent functions:
   permissions (`roleOf/canView/canEdit/canShare`), sharing rules
   (`shareDoc/revokeShare`), search/filter/sort, title & upload validation,
   Markdown ⇄ HTML conversion (a small DOM-independent HTML parser renders
   numbered/nested lists, tables, links with full URLs, and colour/alignment
   as inline HTML), HTML sanitisation, formatting-proof word count,
   find & replace over text nodes, hash share-link encode/decode, on-device
   AI assist, .doc export, auto-snapshot policy, version snapshot/restore,
   commenter permissions, access modes/people list, organisation filters,
   readability/TOC/diff, suggestions, storage estimate, sync-bundle
   build/parse/merge (newer copy wins), and formatting decisions
   (`blockStyleOf/formatBlockTag/enterAction/listTabAction/listEnterAction/
   sizeValueFor/lineSpacingValue` — which block style the dropdown shows,
   what Enter does in a heading, list-nesting limits, current size/spacing).
   Because it is pure, `test.mjs` extracts and unit-tests the exact shipped
   code with Node's built-in assert — 76 tests, no framework.
2. **App layer** — state, rendering, and event wiring. One `state` object
   (`users`, `currentUserId`, `selectedId`, `docs[]`) is the single source of
   truth; every mutation ends in `persist()` + a targeted re-render.
3. **Editor surface** — `contenteditable` with `document.execCommand` formatting.
   Toolbar state is driven by the real selection (`selectionchange` reads the
   block/inline style at the caret); heading Enter splits then converts the
   new block to Paragraph; Tab/Shift+Tab indent/outdent list items (max
   3 levels); point sizes convert only the newly-sized run to an inline
   `font-size: Npt` style.
   Deprecated but universally supported, dependency-free, and more than enough
   for this slice; a framework editor (ProseMirror/TipTap) was rejected because
   its bundle/build weight buys nothing the reviewer can see in this timebox.

## Data model

```js
doc = { id, title, html, ownerId,
        shares: { userId: "viewer"|"commenter"|"editor" },
        accessMode: "private"|"people"|"link", linkRole,
        allowedPeople: [{name,email,role}], folder, tags, starredBy, trashed,
        created, updated, versions: [{ts,title,html,label,authorId}],
        comments: [{id,authorId,text,quote,ts,resolved}],
        suggestions: [{id,authorId,original,proposed,status}],
        activity: [{ts,text,type}] }
```

Persisted as one JSON value in `localStorage`. Formatting survives refresh
because the stored value is the sanitised HTML itself. Autosave is debounced
(500 ms) with a visible Saving/Saved indicator. Automatic snapshots are taken
every ~25 edits or 2 minutes of changes (policy in the pure core, unit-tested).
Share links encode the sanitised document (base64url JSON) in the URL hash
with access mode, link role, the selected-people list, comments and
suggestions; opening one imports it as a shared document with the encoded
role (selected-people links first ask the opener to claim their listed
email). This is link-based access, not account verification — the UI and
README say so plainly. Cloud-free sync has three real paths: same-browser
tabs via BroadcastChannel + storage event (merge by `updated`, tombstones
for permanent deletes, real open-tab presence count), a sync-file
export/import bundle for carrying documents between devices, and manual
WebRTC offer/answer codes for direct device-to-device sync (public STUN
only for peer discovery; no document server; strict NATs may block it).
Real accounts/cloud/CRDT remain the backend roadmap. The AI assist panel is deliberately on-device
(extractive summary + rule-based rewriting, no API key, no network) and is
labelled as such in the UI; simulated presence was removed entirely —
avatars mean access and the open-tab count is the only live presence.

## Prioritisation decisions (and what was rejected)

- **Roles before real-time.** Correct owner/editor/commenter/viewer semantics — including
  a genuinely read-only viewer UI and owner-only share/revoke — demonstrate more
  product judgement than fake live cursors. Presence is shown honestly as
  “with access” avatars plus a real open-tab count, not pretend sync.
- **Import .txt/.md/.html/.docx without libraries.** DOCX zip/XML parsing
  lives in the pure core. Limits (1 MB text / 5 MB docx, types) are stated
  in the UI and enforced in the core, with tests.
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

- `node test.mjs` — 76/76 pass (permissions incl. commenter/viewer comment
  rules, sharing modes + people list + share links, sync-bundle merge, conversion
  incl. numbered lists/tables/URLs, sanitisation, find & replace, AI assist,
  .doc export, auto-snapshot policy, no-external-dependency assertions).
- Both script blocks syntax-checked; no external scripts/styles/CDN. The
  only network touchpoints are user-initiated: WebRTC STUN peer discovery
  and any image URL the user inserts.
- Manual flow check: switch users → owned/shared lists, viewer read-only,
  share/revoke, import, snapshot/restore, comment/resolve, export, refresh
  persistence.

## 30-problem delivery round (2026-12-19)

- **Conflict safety:** sync merges compare against the last-synced fingerprint
  per document; when both tabs changed a document, a banner shows and this
  tab's version is preserved in History as a recovered conflict copy.
- **Backup:** JSON backup/restore of the acting user's **owned** documents only (comments incl.
  replies, shares, snapshots, users, settings, notifications) with confirm.
- **Sanitizer:** browser `DOMParser` + allowlist serializer for tags/attrs/CSS;
  the pure core applies the identical allowlist in Node tests. Word HTML
  (`mso-` styles, `o:p`) is cleaned; scripts/handlers/`javascript:` never survive.
- **DOCX without libraries:** zip central-directory reader (stored +
  deflate-raw via `DecompressionStream`) and an Office Open XML writer
  (stored zip + CRC32) live in the pure core and round-trip in tests.
- **Honesty:** simulated presence removed; avatars mean access, tab count is
  the only live presence; AI assist is labelled on-device; PWA manifest is
  inline but no service-worker/offline claim is made from a single file.
  See `VERIFICATION.md` (76/76 tests).
