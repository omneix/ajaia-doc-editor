# Verification — 30 verified problems (C1–C4, M1–M22, m1–m4)

Date: 2026-12-19. Automated suite: `node test.mjs` → **56/56 pass** (43 previous
regression tests + 13 new). Both script blocks pass `node --check`; no duplicate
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
| M16 | 8 font families incl. Urdu Nastaliq/Naskh, point sizes 8–48 + named sizes, Title/Subtitle/H4–H6, justify; controls reflect caret formatting | Automated formatting tests | Pass |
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
**56/56**.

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
