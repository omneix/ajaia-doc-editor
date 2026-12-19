# AI-native workflow note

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
  restore-never-loses-work. 14 tests, all passing.

## What I changed or rejected from AI output

- **Rejected a framework editor / build pipeline.** The first instinct was a
  bundled editor library; I rejected it — bundle weight and build steps add
  reviewer friction and failure modes without visible benefit in this timebox.
- **Rejected fake real-time collaboration.** Simulated cursors would look
  impressive but misrepresent the product. Presence is labelled honestly
  (“with access”), and the effort went into correct role semantics instead.
- **Rejected .docx import.** It needs a heavy parser; .txt/.md/.html cover the
  same user need. The limit is stated in the UI rather than hidden.
- **Kept the honest limits in the README** instead of letting marketing copy
  overclaim multi-device sync that `localStorage` cannot provide.

## How I verified correctness, UX and reliability

- Ran the automated suite (`node test.mjs` — 14/14 pass) and syntax-checked
  both script blocks; confirmed zero external URLs/dependencies in the file.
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
