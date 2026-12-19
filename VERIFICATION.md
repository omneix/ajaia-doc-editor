# Verification — 30 verified problems (C1–C4, M1–M22, m1–m4)

Date: 2026-12-19. Automated suite at that round: `node test.mjs` → **56/56 pass** (43 previous
regression tests + 13 new). Current suite: **91/91** (see checker round C1–C26 at the end). Both script blocks pass `node --check`; no duplicate
element IDs; every `$("id")` reference resolves. No live push was made for this
fix round — verification below is automated core tests + static UI checks on the
local `index.html`. Browser-only behaviours (390px rendering, WebRTC between two
devices, print preview) still need one human pass on the live link after upload;
they are marked as such rather than claimed as screenshot-verified.

| ID | Fix | Test / proof | Result |
|---|---|---|---|
| C1 | Cross-tab conflict detection vs last-synced fingerprint; banner + toast + notification; this tab's version preserved in History as “Recovered conflict copy”; plain newer sync is not flagged | Automated: both-changed conflict detected, recovered copy html preserved, only-incoming-changed = no conflict | Pass (core); two-tab human check pending upload |
| C2 | Block dropdown always reflects caret block (`selectionchange`); Paragraph converts H1–H6/Quote/Title/Subtitle back via `formatBlock p` | Automated formatting tests + live-verified previous round | Pass |
| C3 | Honest local-first (option b): “Stored only in this browser” notice, **Full backup** export of ALL documents/users/settings/notifications in one file, **Restore backup** replaces state after confirm | Automated backup round-trip: shares, comment replies, snapshots survive; invalid backup rejected | Pass |
| C4 | Timer/simulated presence removed entirely; avatars = access list only; only live presence is real open-tab count; revoke re-renders access/presence instantly; AI panel labelled on-device, “not a cloud LLM” | Automated: no `presenceLines`, no “is viewing”, honest labels present | Pass |
| M1 | Enter at end/middle of heading/quote starts Paragraph; empty heading converts; start inserts paragraph before | Automated `enterAction` tests + live previous round | Pass |
| M2 | Tab/Shift+Tab nesting to 3 levels, markers/numbering per level, indent/outdent buttons, empty item outdents then exits; nested Markdown export | Automated list tests | Pass |
| M3 | Insert table/link/image **plus code block and horizontal rule**; Markdown shortcuts (`#`, `-`, `1.`, `>`, `---`, `**bold**`, `~~strike~~`, `` `code` ``) convert as typed; typed URL + space becomes a real link | Automated `markdownShortcut` tests; code/HR Markdown export | Pass (core); typing feel human-check pending |
| M4 | Find & replace Ctrl+F/H, match count, match-case, replace-all touches text only | Automated replace/count tests | Pass |
| M5 | Mobile 390px bottom nav drawers for Documents/Share/Comments/Panels, touch toolbar, wrapping title/text | Automated UI-presence test + CSS inspection | Pass (static); screenshot human-check pending |
| M6 | Faithful Markdown: ordered lists stay ordered, bullets never become headings, full URLs, tables, nested lists, colour/highlight/alignment/font as inline spans, code fences, `---` | Automated export tests | Pass |
| M7 | **DOCX import** (zip central-directory parse, stored + deflate-raw via `DecompressionStream`, `word/document.xml` → headings/bold/italic/underline/strike/tables/lists/quote; honest toast if compression unreadable), **real DOCX export** (Office Open XML zip built in-file, CRC32), TXT + standalone HTML export, PDF via print (document only); MD import links/images/tables/nested lists/quote/code/strike | Automated DOCX round-trip (export → unzip → XML → HTML), TXT/HTML/MD tests | Pass |
| M8 | Viewer fully read-only incl. comments/replies/resolve; commenter comments/suggests, resolves own; owner/editor resolve any (stated in UI) | Automated role tests incl. reply denial | Pass |
| M9 | Quote-anchored comments, click quote scrolls + flashes anchor, **threaded replies**, 2000-char counter with near-limit warning, no silent truncation, long strings wrap | Automated reply + limit tests; anchor UI present | Pass (core); flash human-check pending |
| M10 | Rename commits on input (350ms debounce) and on `beforeunload`; activity records old → new only after successful persist; invalid title reverts with toast | Automated UI-presence test | Pass (static) |
| M11 | Activity logs comment add/resolve/reopen/delete/reply with actor, plus edits/shares/restores/exports/suggestions/conflicts | Automated activity tests | Pass |
| M12 | Empty states distinguish no-documents / nothing-shared / no-search-results (with query) / trash / starred | Automated `emptyStateMessage` tests | Pass |
| M13 | Three access modes: Private (link off, access cleared) / Only selected people (per-person role + revoke) / Anyone with the link (view/comment/edit); honest link-not-account-verification note | Automated sharing-mode + payload tests | Pass |
| M14 | Trash with restore, permanent delete from trash with confirm, tombstones sync deletions | Automated organisation tests | Pass |
| M15 | Auto + manual + named versions, author, **timestamp to the second**, word count, line diff, restore first saves labelled **“Before restore — …”** version | Automated restore-label test | Pass |
| M16 | 9 font families incl. Urdu Nastaliq/Naskh, point sizes 8–48 + named sizes, Title/Subtitle/H4–H6, justify; controls reflect caret formatting | Automated formatting tests | Pass |
| M17 | Colour/highlight explicit Apply + change event; unchanged default applies; mousedown keeps selection | Automated UI test + live previous round | Pass |
| M18 | Long URLs/words wrap (`overflow-wrap:anywhere`, link `word-break`) in editor, comments, print | CSS inspection + export URL test | Pass (static) |
| M19 | Word count recomputed from content (formatting-proof) + **character count with/without spaces** in meta bar | Automated count tests | Pass |
| M20 | Print/PDF document only: header/footer elements removed, dochead/meta/toolbar/panels hidden in print CSS | Automated print test | Pass (static); print-preview human-check pending |
| M21 | Allowlist sanitizer: browser `DOMParser` parse + allowlist serializer (tags/attrs/CSS), Word `mso-` styles and `o:p` cleaned, scripts/handlers/`javascript:` inert; rich paste sanitised, plain paste preserved. `execCommand` remains only behind the tested formatting layer (isolated, selection-restoring) | Automated Word-HTML payload test | Pass |
| M22 | Folders/tags/starred/trash/duplicate, **in-app notifications** (share/comment/reply/suggest/revoke/conflict, unread count, mark-read), suggesting mode, dark/light theme, **Settings surface** (spellcheck, theme), inline PWA manifest; **no service-worker/offline claim** (cannot register from a single file — stated in UI) | Automated notification/settings/manifest tests | Pass, with honest offline limit |
| m1 | Long sidebar titles wrap and show full title on hover (`title` attribute); header title always full | Automated UI test | Pass |
| m2 | Toolbar buttons `mousedown` preventDefault + selection restore before `execCommand`, so first click applies | Automated UI test | Pass (static) |
| m3 | `spellcheck` on editor + Settings toggle persisted | Automated UI test | Pass |
| m4 | Dark/light theme toggle, readable contrast in both, page colours | Automated UI test | Pass (static) |

## Regression list

All 43 pre-existing tests still pass unchanged (roles, sharing, search,
templates, autosave logic, formatting, lists, export, comments, snapshots,
shortcuts, Ctrl+A scope, paste, RTL/emoji content handling in core). New total:
**77/77**.

## Honest statement (rule 2)

- No real accounts, cloud database, or CRDT co-editing is claimed. Auth is the
  seeded “Acting as” switcher; persistence is this browser's `localStorage`.
  Safety instead: full backup/restore, sync files, share links, tab sync with
  conflict recovery, WebRTC manual peer codes.
- No simulated presence and no cloud-AI claim remain anywhere in the UI.
- PDF is browser print-to-PDF with a document-only stylesheet, not a generated
  PDF binary. DOCX export is real Office Open XML; DOCX import covers
  paragraphs/headings/runs/tables/lists/quotes (images/headers/footnotes in an
  imported .docx are not carried over).
- Offline/PWA: manifest is inline and installable metadata exists, but a
  service worker cannot be registered from this single file, so offline
  opening is explicitly **not** claimed in the UI.

## Audit round 2 — 12-agent audit (critical + major), 2026-12-19

Automated suite: `node test.mjs` → **73/73 pass** (56 previous, 4 assertions
updated for deliberate behaviour changes — TOC heading index, nearest point
size, Alt+N shortcut, print title kept — plus 17 new audit regression tests).
Both script blocks syntax-checked; no duplicate IDs; every `$("id")` resolves.
**No live push was made.**

Critical fixes (all covered by new regression tests):
share-link import wired on init + `hashchange` with hash cleared; copy-link
owner-only with `linkRole` disabled for non-owners and the private-disable
overwrite removed; duplicate banned for viewer/commenter and copies start
private (accessMode/allowedPeople/linkRole/comments/starredBy cleared);
search/view/folder listeners use wrappers (no stale `renderLists`); trashed
documents leave the editor (`ensureSelection` excludes trash); restore-oldest
at the 30 cap no longer crashes (target captured before snapshot, named
versions protected from pruning); `queueSave` captures doc id + html and
`selectDoc`/user-switch/delete/restore flush unsaved typing first; sync
metadata XSS closed by whitelist `cleanSyncDoc` (safe ids, owner, status/role
enums, share keys) plus `escapeHtml` on rendered attributes; equal-timestamp
cross-tab conflicts produce a recovered copy that survives the merge, and
unsaved typing is folded into conflict detection and kept on screen; backup
exports **only documents the acting user owns** (with a warning confirm,
restore warns it replaces everything); WebRTC sends only documents visible
to the acting user, STUN use disclosed, "zero external" claims removed/
qualified everywhere; fake green online dot removed, avatars labelled
"Access"; tombstones cleaned/validated and actually parsed on sync-file
import (previously read off the raw string), backup and storage-event paths.

Major fixes: font dropdown exact first-family match (Nastaliq/Naskh) with
stale reset, px→pt and nearest point size, Ctrl+Shift+X strikethrough,
colour no-selection/false-success toast, Font/Spacing (default) reset
options, multi-block Title class, Quote→Paragraph unwrap; stale savedRange
cleared on doc switch, insert success verified before toasts, markdown
shortcuts guarded inside code/links, typed-URL trailing punctuation, table
prompt validation toasts; comment/suggest tab quote capture, pendingQuote
cleared on switch, share payload preserves comment replies + author ids,
accept/reject notifications, maxlength silent truncation removed with
over-limit counter warnings, viewer comment-delete banned; per-document
auto-snapshot counters, named-version cap protection, versionName cleared,
diff shows title changes/reorder/code/table lines without nested duplicates;
Markdown re-import keeps sanitised raw spans (no literal `<span>`), escapes
and `\|` table pipes round-trip, DOCX link no longer duplicated, TXT export
plain with list markers/link URLs/no nested duplication, print keeps the
title, hides toast/buttons and forces white page (incl. dark page th/mark);
tablet (≤1180px) bottom nav opens panels, focus/reading/language exits in
Settings (reachable on mobile), light-theme contrast raised, bottom-nav
height auto, Escape closes drawers/find; Urdu summarize/improve respect
۔ ؟ 。, tone-unchanged toast is honest, AI append goes to document end,
copy failures toast with fallback, voice errors explain the reason with a
privacy note and RTL insertion for Urdu, Urdu templates are `dir="rtl"` and
template dates are filled at creation time; Recent sorts by `lastOpened`,
folder empty states, `#tag` search, find count updates while typing/on doc
switch, entity-safe find/replace, Alt+N replaces Ctrl+Shift+N, explicit
Ctrl+B/I/U handling with modifier/field guards, TOC index counts empty
headings, Markdown-export leak guards, nested-block word count, readability
Urdu-validity note; docs claims qualified (offline, zero-external, DOCX,
future list, paste) and the submission bundle regenerated from current files.

Honest remaining gaps: browser-only behaviours (tablet/mobile rendering,
two-device WebRTC, print preview, voice recognition, colour-picker feel)
still need one human pass — they are static/core-verified only. Restore
still replaces all browser documents by design (now behind an explicit
warning); same-browser tab sync still carries full local state (one shared
`localStorage` — the visible-only restriction applies to WebRTC/sync-file/
backup leaving the browser). Font-default reset strips font-family/face
from intersecting runs, which is approximate for partially-selected runs.

## Final fix round (2026-12-19, audit coordinators A–F + E critical)

Automated suite: `node test.mjs` → **77/77 pass** (73 previous + 3 final-round
regression tests). Fixed and covered where automatable:

- **DOCX export** now ships `word/styles.xml` (Title/Subtitle/Heading 1–6/
  Quote/List Paragraph/Code/TableGrid with borders) and `word/numbering.xml`
  (bullet + decimal, 3 levels); list paragraphs carry `w:numPr` + `w:ilvl`,
  nested lists stay nested, colour/highlight/alignment/font-size/font-family
  export as run properties, code blocks export line-by-line, images export as
  labelled placeholders, and XML-invalid control characters / lone surrogates
  are stripped so export cannot produce invalid XML.
- **DOCX import** reads `word/_rels/document.xml.rels` (hyperlink targets
  become real links) and `word/numbering.xml` (`w:numPr` lists import as real
  nested `<ul>`/`<ol>` merged into one list, ordered vs bullet preserved);
  `<w:tab/>`/`<w:br/>` become whitespace, never raw tag text; each part is
  size-capped (20 MB decompressed) against zip bombs.
- **Find & replace** is entity-aware: searching `&` or `A & B` matches the
  visible text and replacement can never corrupt `&amp;` into `andamp;`.
- **Quota honesty:** a failed persist shows "⚠ Not saved — storage full"
  instead of a false "✓ Saved"; backup-restore and sync-import success
  toasts only appear when the save actually succeeded.
- **Corruption safety:** persisted state and backup settings/notifications
  are shape-validated (`validateState`/`cleanSettings`/`cleanNotifications`,
  duplicate doc IDs dropped) — corrupted localStorage degrades to clean
  defaults instead of bricking the app.
- **Snapshot byte budget:** version history is capped at 30 versions AND
  ~0.9 MB of snapshot HTML per document (newest always survives).
- **Share links** over ~60 KB warn before copying; **exports flush** pending
  autosave first so the last typed characters are included.
- **Trash** shows an Undo toast; trashed documents open read-only.
  **Conflict banner** has a Dismiss button.
- **Suggesting mode** guards now cover line spacing, font reset, find &
  replace-all, link insert/edit and AI append/replace — no direct-edit
  bypasses. **Point sizes** work at a collapsed caret and re-size
  already-sized text. **Image upload** accepts only PNG/JPG/GIF/WebP/SVG and
  says so (HEIC/BMP/TIFF rejected with a clear message instead of silently
  vanishing on save).
- **Accessibility:** document items open with Enter/Space and carry
  `aria-current`; closed drawers are `inert` + `visibility:hidden` with
  `aria-expanded` on their buttons; tabs use `tablist`/`tab`/`tabpanel` +
  `aria-selected`; toggles expose `aria-pressed`; placeholder-only fields
  have `aria-label`s; toolbar buttons are labelled; the editor is
  `role="textbox" aria-multiline`. Light-theme badges/status/toast/focus/
  selection contrast raised.
- **Mobile:** Urdu toggle and Focus stay reachable in the top bar at 390px,
  focus mode no longer traps (drawers still open, Esc exits focus), share
  grid cannot overflow.
- **Print/PDF:** document title prints in full (and becomes the PDF
  filename), code blocks print readable, headings keep with next line,
  table headers repeat, rows/images do not split, orphans/widows controlled,
  empty-editor placeholder never prints.
- **Voice disclosure:** UI and docs state plainly that some browsers send
  audio to their own speech service; network-touching features are exactly
  WebRTC STUN discovery, voice recognition, and inserted/shared https
  image URLs. No other external requests, no trackers.

Honest limits unchanged: local-first (no accounts/cloud/CRDT — roadmap),
PDF is print-to-PDF, DOCX embedded images export as labelled placeholders
and import does not extract embedded images/headers/footnotes, Urdu UI is
the main labels (not every string), and browser-only behaviour (390px
rendering, two-device WebRTC, voice, print preview) still wants one human
pass on the live link before submission.


## Responsive final round (390 / 768 / 1280)

Header wraps with `min-width:0` (logo owns its row on phones, Focus/Urdu and the user switcher share the next row without truncation); tablet hides tagline/presence label/page-colour and stacks New-document and share fields; document title owns a full row at every size; toolbar is a clearly scrollable single row with a visible thin scrollbar; panel tabs are a 3-column grid so “AI assist” never clips; email inputs are fully styled `width:100%`; status bar wraps instead of clipping; mobile bottom nav uses `minmax(0,1fr)` columns. Verified by `node test.mjs` responsive assertions; live visual pass still pending (no live push in this round).

## Checker round C1–C26 (2026-12-19, four checker agents + single-writer fix)

Automated suite: `node test.mjs` → **91/91 pass** (77 previous + 14 checker-round
regression tests; two stale string assertions updated for `flushAll` /
`validateStateDetailed`). Both script blocks pass `node --check`; no duplicate
element IDs; every `$("id")` reference resolves. **No live push was made.**
Additionally a throwaway DOM-stub harness (not shipped) exercised init,
rename, trash/undo toast, snapshot, corrupt + partial-corrupt load (KEY
untouched, quarantine written, recovery keep), quota failure + retry via the
save-state click, pagehide flush, merge-before-write share preservation, and
empty-state → create re-enabling controls. Browser-only behaviour (real
tablet rendering, canvas photo downscale, two-tab timing, print preview)
still wants one human pass on the live link.

| ID | Verdict | Fix / proof |
|---|---|---|
| C1 | Fixed (verified, kept) | Autosave captures doc id + html; flush on switch; queue/flush retain-on-failure added |
| C2 | Fixed (hardened) | Allowlist sanitizer; links https/mailto only, images https + data png/jpeg/gif/webp (no svg), CSS font-size/line-height clamped, `initials()` escaped everywhere |
| C3 | Fixed | Authoritative `lastPersistOk`/`dirtySincePersist`; `renderSaveState` never flips to Saved after failure; failed save retained (`pendingSave`/`pendingRename`/`failedPersistRaw`) and retried on flush/save-state click; mutation handlers check `persist()` and suppress success toasts; sync writes go through `persist()` (no silent catch); no broadcast of unsaved state |
| C4 | Fixed | Idempotent `flushAll` (rename + save + failed-persist retry) on `pagehide`, `visibilitychange` hidden and `beforeunload` |
| C5 | Fixed | `revision`+`updated` bump on share/revoke/comment/access/trash/folder/tags/suggestions/ownership/star/link-role/snapshot/restore; fingerprint includes metadata; divergent older incoming preserved as recovered copy (prune-exempt); merge-before-write re-reads storage with three-way metadata merge against a baseline snapshot |
| C6 | Fixed | Present-but-invalid ≠ absent: raw quarantined to `ajaia-docs-v1-corrupt-backup`, recovery banner (download / keep recovered / start fresh), seed/cleaned state never persisted over KEY until user chooses, dropped-doc count reported |
| C7 | Fixed (verified, kept) | Restore captures target before snapshot; oldest-at-cap no crash |
| C8 | Fixed | Before-restore + Recovered versions prune-exempt (auto/manual then named pruned instead; abort + warning if only protected remain); rename commits before restore; persist checked on restore |
| C9 | Fixed | Rename captured as `{docId,title,renameFrom}`; `flushAll` before share/revoke/access/transfer/restore/delete/duplicate/switch; share/revoke bump revision; revoked-with-unsaved becomes a standalone recovered copy |
| C10 | Fixed | `renderEmptyState` clears access/comments/versions/meta/sharing/org/suggestions/TOC, disables document controls (re-enabled on selection), placeholder editor, save-state `—` |
| C11 | Fixed (verified, kept) | Trash + undo; undo now re-fetches by id and revalidates owner/trashed |
| C12 | Fixed (verified, kept) | Viewer cannot comment/reply/resolve; viewer Delete-comment button hidden |
| C13 | Fixed | Backdrop scoped to ≤720px; 721–1180px Documents focuses the static sidebar; focus-mode drawer overrides apply ≤1180px so bottom nav works in focus mode |
| C14 | Fixed | `withFocusPreserved` with stable `data-focus-key`s across list/access/comments/versions re-renders; drawer open focuses inside, close returns focus to opener |
| C15 | Fixed | Skip link to editor (visible on focus, moves focus into the editor) |
| C16 | Fixed (verified, kept) | Honest local-first labelling, backup/restore, no cloud/presence claims |
| C17 | Fixed (verified, kept) | Prose/word-count correctness kept under linear `stripTags` |
| C18 | Fixed | Linear HTML tokenizer replaces regex `parseHtml`; depth cap 100 in parser/`sanitizeNode`/`inlineNodeMd`; 5M-char input guard; `<a a="b" ×24 !…` payload sanitises in <1s (test-asserted); `<` in text preserved |
| C19 | Fixed (verified, kept) | Print/PDF document-only with honest toast/title handling |
| C20 | Fixed (verified, kept) | Paste sanitised/plain preserved; image paste now routed to the photo pipeline |
| C21 | Fixed | Preflight type/size (≤15 MB in), canvas downscale max 1600px targeting ≤~500 KB, paste/drop images use the same pipeline, success toast only after persist, persistent not-saved flag |
| C22 | Fixed | Permanent delete revalidates after confirm (still trashed/owned, revision unchanged, storage re-read), tombstones deduped, persist checked before success toast, undo re-fetches + validates; Delete-forever reachable from Trash list |
| C23 | Fixed | Global snapshot budget (~2.5 MB all docs) + per-doc budget, prune on load/snapshot/restore/sync, per-version Delete UI + Delete-auto-snapshots, persist honoured in snapshot/restore/auto, storage + version meters warn at 70%/90% |
| C24 | Fixed (verified, kept) | Sync/state metadata whitelist-validated (`cleanSyncDoc`), rendered attributes escaped |
| C25 | Fixed (verified, kept) | Shape-invalid state validated; now also quarantined/reported (C6) |
| C26 | Fixed | Linear `stripTags`/`replaceText`/`countOccurrences`/`inlineMd`/`docxXmlToHtml` scans (indexOf-driven, test-asserted <1s on large inputs) |

Honest limits: quota/corruption/cross-tab behaviour is core- + DOM-stub-
verified, not yet human-verified in two real browser tabs; canvas photo
downscale and tablet/focus drawer rendering need a live visual pass;
three-way merge resolves simultaneous same-field edits by revision winner
(loser content preserved as a recovered copy), it is not a CRDT.

## 5-checker round (2026-12-19, single writer, no live push)

Automated suite: `node test.mjs` → **105/105 pass** (91 previous + 14 new
5-checker regression tests; 4 stale assertions updated for deliberate
behaviour changes: quote paragraphs, trashed duplicate banned, invalid
access-mode inference, revision-exemption removal). Both script blocks pass
syntax check; no duplicate IDs; every `$("id")` resolves. **No live push.**

Critical/high fixed and test-covered where automatable:
concurrent-edit ancestry (baseline divergence only, no revision exemption,
recovered copy mandatory + deduped, baseline advances only after successful
persist/adoption); sync/WebRTC ownership hijack blocked (untrusted transfer
needs explicit confirm) and tombstone delete authorization (owner-stamped
tombstones; ownerless only from same-browser); backup-restore/start-fresh
generation epoch (stale tabs adopt the new world, pending typing/rename
discarded with notice, trash-undo generation-checked); pending typing/rename
folded into conflict detection for any document, downgrade/trash/revoke with
unsaved work preserved as a recovered copy; conflict three-way merge now
unions versions + activity; access mode governs (private overrides stale
shares, private invariant in share/clean/payload, private payload refused);
trashed documents read-only in core (`canEdit`/`canComment`/`canDuplicate`
false) and UI controls; per-version Delete button in the final render plus
protected-version hard cap (15, oldest pruned with warning); suggestion
anchor (full selection, no silent truncation, occurrence index, cross-
formatting replacement, author withdraw); people claim by email or exact
name with hashed claims in the payload (no plain names/emails), link role
governs in link mode, owner capped at editor, exact single-entry remove,
emails owner-only in UI and redacted in peer/file bundles; drop/paste always
`preventDefault` + sanitise (no tag-regex gate, reading/trashed/viewer
blocked); Markdown unclosed span/link/bold linear (dead-delimiter); code
block MD/TXT/DOCX verbatim, TXT div/bare/inline text kept, sanitizer void
tags (`source`/`base`/`embed`/…) no longer swallow the document, DOCX
unsupported compression errors instead of empty success, 5M truncation
warned on import/paste/drop/sync/export; quote Paragraph/Enter extraction
preserves order with following siblings in a new quote; find/replace
cross-run with Turkish-safe length-preserving fold, stale detached selection
dropped, Replace All undo-preserving with caret restore, Find next with
match position; light-theme mobile-nav contrast, editor `tabindex=0`,
drawer focus trap, Urdu editor RTL, voice captured to its document (wrong-
doc insert refused, transcript parked in AI box), page colour reachable at
≤1180px via Settings, commenter Suggest button enabled.

Major fixed where feasible: corrupt-shape storage invalid (not valid-empty),
quota emergency prune of auto snapshots + stale quarantine then retry,
backup dropped docs/users reported, tombstone ping-pong persist removed
(persist only on actual change), crafted revision clamped, cap-trimming
warnings on sync/backup/share, notifications on revoke/private/trash,
activity cap unified at 80 with per-document edit throttle, folder/tag/
search case-insensitive, comment actions by id not index, compact
topbar/dochead at ≤1180/720px, AI append/replace reading+trash guarded and
undo-preserving, templates gallery focus + `aria-expanded`, print long title
wraps, Ctrl+K opens the drawer on mobile/focus, Escape exits reading,
Ctrl+S guarded in reading, indent `margin-left` survives sanitizer, font
sizes 1/4/6 map to pt options (never blank), Markdown shortcut window
2000 chars + ordered-list start number, toolbar active/`aria-pressed`
state, MD round-trip nested emphasis/`<br>`/paren URLs/nested lists, DOCX
real hyperlink rels + per-list numbering restart + container recursion +
formatting-off (`w:b w:val="false"`) honoured, Urdu filename slug kept,
duplicate titles uniquified on create/import.

Honest remaining gaps: browser-only behaviour still needs one human pass on
the live link after upload — real two-tab timing, drawer focus trap feel,
quote Enter in a real contenteditable, voice recognition, WebRTC between
devices, print preview, 390/768px rendering. Claim hashes are a leak-
reduction measure, not cryptography: link-based access is still not account
verification, and a determined link holder could brute-force a weak name.
Internal seeded-user shares still apply in link mode (the link role governs
link importers). Protected versions beyond the cap are pruned oldest-first
with a warning rather than kept forever. No CRDT/accounts/cloud is claimed.
