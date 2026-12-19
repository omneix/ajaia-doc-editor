# AI-native workflow note — AJAIA Docs

I built this with an AI coding assistant used intentionally and extensively, as
the brief encourages — but I directed the product decisions, and I verified
everything myself before calling it done.

## How I used AI

- **Scoping first, code second.** I gave the assistant the brief and my
  priorities (core loop complete before stretch features; depth over shallow
  coverage; no paid dependencies; reviewer must be able to open it instantly).
  We agreed the slice — editor + roles/sharing + import/export + comments +
  version history in one self-contained file — before any code was written.
- **Generation in layers.** Pure core logic first (permissions, conversion,
  sanitisation, validation), then the UI/app layer, then tests and docs. Small
  layers meant I could review each piece instead of receiving one giant blob.
- **Tests as the contract.** I asked for automated tests against the exact
  shipped core (extracted from `index.html`), covering the risky rules:
  who can view/edit/share, upload limits, XSS sanitisation, and
  restore-never-loses-work, share-link round-trip, and the on-device AI
  assist, sharing modes, sync-bundle merge. 77 tests, all passing.

## What I changed or rejected from AI output

- **Rejected a framework editor / build pipeline.** The first instinct was a
  bundled editor library; I rejected it — bundle weight and build steps add
  reviewer friction and failure modes without visible benefit in this timebox.
- **Rejected fake real-time collaboration.** Simulated cursors would look
  impressive but misrepresent the product. Simulated presence was deleted;
  the real sync that does exist — same-browser
  tab sync with a real tab count, share links, sync files, manual WebRTC
  peer codes — is described exactly, including that link access without a
  server is not account verification.
- **Rejected a fake cloud-AI claim.** The in-product AI assist is a small
  on-device helper (no API key, no network); the UI says exactly that instead
  of implying a hosted LLM.
- **Initially rejected .docx import** as needing a heavy parser; later shipped a small in-core zip/XML parser instead (see ARCHITECTURE.md). .txt/.md/.html cover the
  same user need. The limit is stated in the UI rather than hidden.
- **Kept the honest limits in the README** instead of letting marketing copy
  overclaim multi-device sync that `localStorage` cannot provide.

## How I verified correctness, UX and reliability

- Ran the automated suite (`node test.mjs` — 77/77 pass) and syntax-checked
  both script blocks; confirmed no external scripts/styles/CDN in the file
  (WebRTC STUN peer discovery is user-initiated and disclosed).
- Walked the product as each seeded user: Bilal (owner), Sara (editor),
  Ahmed (viewer — confirmed the editor, toolbar and title are truly read-only).
- Checked the destructive paths: revoke access, delete document (owner-only,
  confirmed), restore an old version (current state is snapshotted first).
- Checked failure paths: empty title, wrong file type, oversize file, sharing
  as a non-owner — each produces a clear error instead of silent failure.
- Refreshed the page to confirm documents, formatting, shares and comments
  persist.

## Where AI materially sped me up

Boilerplate UI/CSS, the Markdown ⇄ HTML converters, and test scaffolding —
hours of typing compressed into reviewable chunks. The judgement calls
(scope, roles-first, honest presence, no-backend deployment) were mine; AI
executed them fast.

- **30-problem round:** tester report treated as the contract — every
  C/M/m item mapped in `VERIFICATION.md`, root-cause fixes (allowlist
  sanitizer, conflict fingerprints, backup/restore, DOCX zip/XML in core),
  simulated presence deleted rather than relabelled, and 13 new automated
  tests added (77/77 pass). Browser-only checks are marked pending human
  verification instead of claimed.
