// Automated tests for Omneix Docs core logic.
// Run: node test.mjs   (no dependencies; extracts the pure core from index.html)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert/strict";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "index.html"), "utf8");

// No external dependencies: the app must work offline / with no paid services.
assert.ok(!/<script[^>]+src=/i.test(html), "no external scripts");
assert.ok(!/<link[^>]+href=["']https?:/i.test(html), "no external stylesheets");
assert.ok(!/https?:\/\/cdn\./i.test(html), "no CDN references");

const match = html.match(/<script id="core">([\s\S]*?)<\/script>/);
assert.ok(match, "core script block exists");
eval(match[1]); // attaches DocCore to globalThis
const C = globalThis.DocCore;
assert.ok(C, "DocCore exported");

let passed = 0;
function check(name, fn) { fn(); passed++; console.log("  ✓ " + name); }

console.log("Omneix Docs — core tests");

check("escapeHtml neutralises markup", () => {
  assert.equal(C.escapeHtml('<img src=x onerror="pwn">'),
    "&lt;img src=x onerror=&quot;pwn&quot;&gt;");
});
check("word count + reading time", () => {
  assert.equal(C.countWords("<p>Hello <b>brave</b> new world</p>"), 4);
  assert.equal(C.countWords(""), 0);
  assert.equal(C.readingTimeMin(0), 0);
  assert.equal(C.readingTimeMin(450), 3);
});
check("roles: owner / editor / viewer / stranger", () => {
  const d = { ownerId: "bilal", shares: { sara: "editor", ahmed: "viewer" } };
  assert.equal(C.roleOf(d, "bilal"), "owner");
  assert.equal(C.canEdit(d, "sara"), true);
  assert.equal(C.canEdit(d, "ahmed"), false);
  assert.equal(C.canView(d, "ahmed"), true);
  assert.equal(C.canView(d, "stranger"), false);
  assert.equal(C.canShare(d, "sara"), false);
});
check("sharing rules enforced", () => {
  const d = { ownerId: "bilal", shares: {} };
  assert.equal(C.shareDoc(d, "sara", "ahmed", "editor").ok, false, "non-owner cannot share");
  assert.equal(C.shareDoc(d, "bilal", "bilal", "editor").ok, false, "cannot share with owner");
  assert.equal(C.shareDoc(d, "bilal", "ahmed", "admin").ok, false, "invalid role rejected");
  assert.equal(C.shareDoc(d, "bilal", "ahmed", "viewer").ok, true);
  assert.equal(d.shares.ahmed, "viewer");
  assert.equal(C.shareDoc(d, "bilal", "ahmed", "editor").ok, true, "role can be upgraded");
  assert.equal(C.revokeShare(d, "sara", "ahmed").ok, false);
  assert.equal(C.revokeShare(d, "bilal", "ahmed").ok, true);
  assert.equal(C.canView(d, "ahmed"), false);
});
check("filterDocs respects visibility + search", () => {
  const docs = [
    { id: "1", title: "Roadmap", html: "<p>launch plan</p>", ownerId: "bilal", shares: {}, updated: 2 },
    { id: "2", title: "Secret", html: "<p>launch codes</p>", ownerId: "sara", shares: {}, updated: 3 },
    { id: "3", title: "Shared plan", html: "<p>hello</p>", ownerId: "sara", shares: { bilal: "viewer" }, updated: 1 },
  ];
  assert.deepEqual(C.filterDocs(docs, "bilal", "").map(d => d.id), ["1", "3"]);
  assert.deepEqual(C.filterDocs(docs, "bilal", "launch").map(d => d.id), ["1"]);
  assert.deepEqual(C.sortByRecent(docs).map(d => d.id), ["2", "1", "3"]);
});
check("title validation", () => {
  assert.equal(C.validateTitle("  ").ok, false);
  assert.equal(C.validateTitle("x".repeat(121)).ok, false);
  assert.deepEqual(C.validateTitle("  My doc "), { ok: true, value: "My doc" });
});
check("upload validation: type + size limits", () => {
  assert.equal(C.validateUpload("notes.md", 500).ok, true);
  assert.equal(C.validateUpload("page.html", 500).ok, true);
  assert.equal(C.validateUpload("evil.exe", 500).ok, false);
  assert.equal(C.validateUpload("big.txt", C.MAX_UPLOAD_BYTES + 1).ok, false);
  assert.equal(C.validateUpload("empty.txt", 0).ok, false);
});
check("markdown import converts structure", () => {
  const out = C.mdToHtml("# Title\n\nHello **bold** and *italic*\n\n- one\n- two\n\n1. first\n2. second\n\n> quote");
  assert.match(out, /<h1>Title<\/h1>/);
  assert.match(out, /<b>bold<\/b>/);
  assert.match(out, /<i>italic<\/i>/);
  assert.match(out, /<ul>[\s\S]*<li>one<\/li>[\s\S]*<\/ul>/);
  assert.match(out, /<ol>[\s\S]*<li>first<\/li>[\s\S]*<\/ol>/);
  assert.match(out, /<blockquote>quote<\/blockquote>/);
});
check("markdown import escapes raw HTML (no injection)", () => {
  const out = C.mdToHtml("Hi <script>alert(1)</script>");
  assert.ok(!out.includes("<script>"));
  assert.match(out, /&lt;script&gt;/);
});
check("txt import makes paragraphs", () => {
  assert.equal(C.txtToHtml("one\n\ntwo"), "<p>one</p>\n<p>two</p>");
});
check("sanitizeHtml strips scripts and handlers", () => {
  const out = C.sanitizeHtml('<p onclick="x()">hi</p><script>alert(1)</script><a href="javascript:evil()">l</a>');
  assert.ok(!out.includes("<script"));
  assert.ok(!out.includes("onclick"));
  assert.ok(!out.includes("javascript:"));
  assert.match(out, /<p>hi<\/p>/);
});
check("html -> markdown export round-trips structure", () => {
  const md = C.htmlToMd("<h1>Title</h1><p>Hello <b>bold</b></p><ul><li>one</li><li>two</li></ul>");
  assert.match(md, /# Title/);
  assert.match(md, /\*\*bold\*\*/);
  assert.match(md, /- one/);
});
check("version snapshot + restore never loses current state", () => {
  const d = { title: "V1", html: "<p>one</p>", versions: [], updated: 1 };
  C.snapshot(d, 100);
  d.title = "V2"; d.html = "<p>two</p>";
  assert.equal(C.restoreVersion(d, 0, 200).ok, true);
  assert.equal(d.title, "V1");
  assert.equal(d.versions[0].title, "V2", "pre-restore state was snapshotted");
  assert.equal(C.restoreVersion(d, 99, 300).ok, false);
});
check("snapshot history is capped", () => {
  const d = { title: "T", html: "<p>x</p>", versions: [] };
  for (let i = 0; i < 40; i++) C.snapshot(d, i);
  assert.equal(d.versions.length, 30);
});

console.log(`\nAll ${passed} tests passed.`);
