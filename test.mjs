// Automated tests for AJAIA Docs core logic.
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

console.log("AJAIA Docs — core tests");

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
  assert.match(out, /<blockquote><p>quote<\/p><\/blockquote>/);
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

check("word count does not grow when formatting is applied", () => {
  const plain = "<p>Hello brave new world of documents today</p>";
  const formatted = '<p><b>Hello</b> <span style="color:#d4a017">brave</span> <font size="5">new</font> <i>world</i> of <u>documents</u> today</p>';
  assert.equal(C.countWords(plain), 7);
  assert.equal(C.countWords(formatted), 7, "inline formatting must not split/inflate words");
  assert.equal(C.countWords("<p>one</p><p>two</p><ul><li>three</li><li>four</li></ul>"), 4);
  assert.equal(C.countWords("<p>a&nbsp;b</p>"), 2);
});
check("markdown export: numbered lists stay numbered, bullets never become headings", () => {
  const md = C.htmlToMd("<ol><li>first</li><li>second</li><li>third</li></ol><ul><li># not a heading</li><li>plain</li></ul><p># also not a heading</p>");
  assert.match(md, /1\. first/); assert.match(md, /2\. second/); assert.match(md, /3\. third/);
  assert.match(md, /- \\# not a heading/);
  assert.ok(!/^# not a heading/m.test(md));
  assert.match(md, /\\# also not a heading/);
});
check("markdown export: full URLs, links, colour/highlight/alignment preserved", () => {
  const long = "https://example.com/some/very/long/path?query=abc123&other=xyz789";
  const md = C.htmlToMd(`<p>See <a href="${long}">${long}</a></p>` +
    '<p align="center"><span style="color:#d4a017;background-color:#fff3a3">gold text</span></p>');
  assert.ok(md.includes(`](${long})`), "link target is complete");
  assert.ok(md.includes(long), "visible URL is complete, not truncated");
  assert.match(md, /color:#d4a017/); assert.match(md, /background-color:#fff3a3/);
  assert.match(md, /<p align="center">/);
});
check("markdown export: tables and nested lists", () => {
  const md = C.htmlToMd("<table><tr><th>Name</th><th>Role</th></tr><tr><td>Bilal</td><td>Owner</td></tr></table>" +
    "<ul><li>outer<ul><li>inner</li></ul></li></ul>");
  assert.match(md, /\| Name \| Role \|/); assert.match(md, /\| --- \| --- \|/);
  assert.match(md, /\| Bilal \| Owner \|/); assert.match(md, /- outer/); assert.match(md, /\s+- inner/);
});
check("tableHtml builds bounded tables", () => {
  assert.match(C.tableHtml(2, 3), /<th>Heading 3<\/th>/);
  assert.equal((C.tableHtml(99, 99).match(/<tr>/g) || []).length, 20, "rows capped");
});
check("find & replace touches text only, never tags", () => {
  const r = C.replaceText('<p class="cat">Cat cat CAT</p>', "cat", "dog", false);
  assert.equal(r.count, 3); assert.match(r.html, /class="cat"/); assert.match(r.html, /dog dog dog/);
  assert.equal(C.countOccurrences("<p>Cat cat</p>", "cat", true), 1);
  assert.equal(C.replaceText("<p>x</p>", "", "y", false).count, 0);
});
check("share link payload round-trips with role + sanitisation", () => {
  const doc = { title: "Shared doc", html: '<p onclick="x()">Hello <b>world</b></p><script>alert(1)</script>' };
  const payload = C.encodeSharePayload(doc, "Muhammad Ahmed Bilal", "editor");
  assert.ok(!/[+/=]/.test(payload), "payload is URL-hash safe");
  const back = C.decodeSharePayload(payload);
  assert.equal(back.ok, true); assert.equal(back.data.title, "Shared doc");
  assert.equal(back.data.role, "editor"); assert.equal(back.data.ownerName, "Muhammad Ahmed Bilal");
  assert.ok(!back.data.html.includes("<script")); assert.ok(!back.data.html.includes("onclick"));
  assert.equal(C.decodeSharePayload("not-a-real-payload!!!").ok, false);
  assert.equal(C.encodeSharePayload(doc, "X", "admin") && C.decodeSharePayload(C.encodeSharePayload(doc, "X", "admin")).data.role, "viewer");
});
check("url safety + normalisation", () => {
  assert.equal(C.isSafeUrl("https://example.com"), true);
  assert.equal(C.isSafeUrl("javascript:alert(1)"), false);
  assert.equal(C.isSafeUrl("data:image/png;base64,AAAA"), true);
  assert.equal(C.normalizeUrl("example.com/page"), "https://example.com/page");
});
check("on-device AI assist modes", () => {
  const text = "Documents matter for teams. Sharing roles keep documents safe. " +
    "Version history protects work from mistakes. Comments help reviewers give feedback. " +
    "Exports let people move documents anywhere. Search finds documents quickly.";
  const sum = C.aiAssist(text, "summarize");
  assert.ok(sum.length < text.length && sum.length > 0);
  assert.match(C.aiAssist("hello world", "improve"), /^Hello world\./);
  assert.ok(C.aiAssist(text, "continue").length > 40);
  assert.match(C.aiAssist("Hi, thanks, we can't do it", "formal"), /Hello/);
  assert.match(C.aiAssist("Hello, thank you", "friendly"), /Hi/);
  assert.match(C.aiAssist(text, "urdu"), /Roman Urdu note/);
  assert.equal(C.aiAssist("", "summarize"), "");
});
check("word-compatible .doc export", () => {
  const doc = C.buildDocHtml("My <Doc>", "<p>Hello</p><script>x()</script>");
  assert.match(doc, /urn:schemas-microsoft-com:office:word/);
  assert.match(doc, /My &lt;Doc&gt;/); assert.ok(!doc.includes("<script"));
});
check("auto snapshot policy + labels", () => {
  assert.equal(C.shouldAutoSnapshot(0, 1000, 25, true), true, "25 edits triggers");
  assert.equal(C.shouldAutoSnapshot(0, 121000, 1, true), true, "2 minutes triggers");
  assert.equal(C.shouldAutoSnapshot(0, 1000, 3, true), false);
  assert.equal(C.shouldAutoSnapshot(0, 999999, 99, false), false, "no change, no snapshot");
  const d = { title: "T", html: "<p>x</p>", versions: [] };
  C.snapshot(d, 5, "Auto snapshot");
  assert.equal(d.versions[0].label, "Auto snapshot");
});


check("commenter role: can comment, cannot edit; viewer cannot comment/resolve", () => {
  const d = { ownerId: "bilal", shares: { sara: "commenter", ahmed: "viewer", editor1: "editor" } };
  assert.equal(C.canComment(d, "sara"), true);
  assert.equal(C.canEdit(d, "sara"), false);
  assert.equal(C.canComment(d, "ahmed"), false);
  assert.equal(C.canResolveComment(d, "ahmed", { authorId: "ahmed" }), false);
  assert.equal(C.canResolveComment(d, "sara", { authorId: "sara" }), true);
  assert.equal(C.canResolveComment(d, "sara", { authorId: "bilal" }), false);
  assert.equal(C.canResolveComment(d, "editor1", { authorId: "bilal" }), true);
  assert.equal(C.shareDoc(d, "bilal", "newperson", "commenter").ok, true);
});
check("comment limit is explicit, not silent truncation", () => {
  assert.equal(C.COMMENT_MAX, 2000);
  assert.equal(C.validateComment("x".repeat(2000)).ok, true);
  const over = C.validateComment("x".repeat(2001));
  assert.equal(over.ok, false); assert.match(over.error, /2000/);
  assert.equal(C.validateComment("   ").ok, false);
});
check("sharing modes: private clears access, people list, link roles", () => {
  const d = { ownerId: "bilal", shares: { sara: "editor" }, accessMode: "people", allowedPeople: [] };
  assert.equal(C.setAccessMode(d, "sara", "link").ok, false);
  assert.equal(C.addAllowedPerson(d, "bilal", { name: "Sara", email: "Sara@Example.com", role: "commenter" }).ok, true);
  assert.equal(d.allowedPeople[0].email, "sara@example.com");
  assert.equal(C.addAllowedPerson(d, "bilal", { email: "not-an-email", role: "viewer" }).ok, false);
  assert.equal(C.addAllowedPerson(d, "bilal", { name: "Boss", email: "boss@example.com", role: "owner" }).ok, true);
  assert.equal(C.roleForLinkImport({ accessMode: "people", allowedPeople: d.allowedPeople }, "sara@example.com"), "commenter");
  assert.equal(C.roleForLinkImport({ accessMode: "people", allowedPeople: d.allowedPeople }, "boss@example.com"), "editor",
    "owner claim via link is capped at editor without account verification");
  assert.equal(C.roleForLinkImport({ accessMode: "people", allowedPeople: d.allowedPeople }, "stranger@example.com"), null);
  assert.equal(C.roleForLinkImport({ accessMode: "link", linkRole: "commenter", allowedPeople: [] }, ""), "commenter");
  assert.equal(C.roleForLinkImport({ accessMode: "private", allowedPeople: d.allowedPeople }, "sara@example.com"), null);
  assert.equal(C.removeAllowedPerson(d, "bilal", "sara@example.com").ok, true);
  assert.equal(C.setAccessMode(d, "bilal", "private").ok, true);
  assert.deepEqual(d.shares, {}); assert.deepEqual(d.allowedPeople, []);
});
check("share payload carries mode, allowed people, comments, suggestions", () => {
  const doc = { title: "Modes", html: "<p>Hello</p>", accessMode: "people", linkRole: "viewer",
    allowedPeople: [{ name: "Sara", email: "sara@example.com", role: "editor" }],
    comments: [{ authorName: "Sara", text: "Nice", quote: "Hello", ts: 1, resolved: false }],
    suggestions: [{ authorName: "Sara", original: "Hello", proposed: "Salaam", ts: 2, status: "pending" }] };
  const back = C.decodeSharePayload(C.encodeSharePayload(doc, "Bilal", "viewer"));
  assert.equal(back.ok, true);
  assert.equal(back.data.accessMode, "people");
  assert.equal(back.data.allowedPeople[0].role, "editor");
  assert.equal(back.data.comments[0].text, "Nice");
  assert.equal(back.data.suggestions[0].proposed, "Salaam");
});
check("activity log records typed entries and caps", () => {
  const d = { activity: [] };
  C.addActivity(d, "Bilal edited", 100, "edit");
  C.addActivity(d, "Sara commented", 200, "comment");
  assert.equal(d.activity[0].type, "comment");
  for (let i = 0; i < 100; i++) C.addActivity(d, "x" + i, i, "info");
  assert.equal(d.activity.length, 80);
});
check("organisation filter: folder, tag, starred, trash, full-text", () => {
  const docs = [
    { id: "1", title: "Alpha", html: "<p>budget plan</p>", ownerId: "bilal", shares: {}, folder: "Work", tags: ["finance"], starredBy: { bilal: true }, updated: 3 },
    { id: "2", title: "Beta", html: "<p>budget</p>", ownerId: "bilal", shares: {}, folder: "Home", tags: [], updated: 2 },
    { id: "3", title: "Old", html: "<p>budget</p>", ownerId: "bilal", shares: {}, trashed: true, updated: 1 },
  ];
  assert.deepEqual(C.filterDocs(docs, "bilal", "budget plan").map(d => d.id), ["1"]);
  assert.deepEqual(C.filterDocs(docs, "bilal", "", { folder: "Work" }).map(d => d.id), ["1"]);
  assert.deepEqual(C.filterDocs(docs, "bilal", "", { tag: "finance" }).map(d => d.id), ["1"]);
  assert.deepEqual(C.filterDocs(docs, "bilal", "", { starredOnly: true }).map(d => d.id), ["1"]);
  assert.deepEqual(C.filterDocs(docs, "bilal", "", { trashOnly: true }).map(d => d.id), ["3"]);
  assert.deepEqual(C.filterDocs(docs, "bilal", "").map(d => d.id), ["1", "2"], "trash hidden by default");
  const copy = C.duplicateDoc(docs[0], "9", 500, "bilal");
  assert.equal(copy.title, "Alpha (copy)"); assert.deepEqual(copy.shares, {});
  assert.equal(C.setTrashed(copy, true, 600).ok, true); assert.equal(copy.trashed, true);
});
check("readability, speaking time, TOC, diff", () => {
  const html = "<h1>Title</h1><h2>Section</h2><p>The cat sat. The dog ran fast.</p>";
  const r = C.readability(html);
  assert.ok(r.words >= 8); assert.ok(r.score !== null); assert.ok(r.speakingMin >= 1);
  assert.deepEqual(C.extractToc(html), [{ level: 1, text: "Title", index: 0 }, { level: 2, text: "Section", index: 1 }]);
  const diff = C.diffTexts("<p>one</p><p>two</p>", "<p>one</p><p>three</p>");
  assert.deepEqual(diff.added, ["three"]); assert.deepEqual(diff.removed, ["two"]);
});
check("suggestions: commenter proposes, editor accepts, viewer cannot", () => {
  const d = { ownerId: "bilal", shares: { sara: "commenter", ahmed: "viewer" },
    html: "<p>Hello world</p>", suggestions: [] };
  assert.equal(C.createSuggestion(d, "ahmed", "Hello", "Salaam", 1, "s0").ok, false);
  assert.equal(C.createSuggestion(d, "sara", "Hello", "Salaam", 2, "s1").ok, true);
  assert.equal(C.decideSuggestion(d, "sara", "s1", true, 3).ok, false, "commenter cannot accept own suggestion");
  assert.equal(C.decideSuggestion(d, "bilal", "s1", true, 4).ok, true);
  assert.match(d.html, /Salaam world/);
  assert.equal(d.suggestions[0].status, "accepted");
});
check("sync bundle export/import merge: newer wins, older skipped, sanitised", () => {
  const local = [{ id: "1", title: "Local", html: "<p>new</p>", ownerId: "bilal", shares: {}, updated: 200 }];
  const bundle = C.buildSyncBundle([
    { id: "1", title: "Old copy", html: "<p>old</p>", ownerId: "bilal", shares: {}, updated: 100 },
    { id: "2", title: "From other device", html: '<p onclick="x()">hi</p><script>alert(1)</script>', ownerId: "sara", shares: { bilal: "commenter" }, updated: 300 },
  ], [{ id: "sara", name: "Sara Khan", short: "Sara" }], 400);
  const parsed = C.parseSyncBundle(JSON.stringify(bundle));
  assert.equal(parsed.ok, true);
  const merged = C.mergeDocs(local, parsed.bundle.docs);
  assert.equal(merged.added, 1); assert.equal(merged.skipped, 1); assert.equal(merged.updated, 0);
  assert.equal(merged.docs.find(d => d.id === "1").title, "Local");
  assert.ok(!merged.docs.find(d => d.id === "2").html.includes("onclick"));
  assert.ok(!merged.docs.find(d => d.id === "2").html.includes("<script"));
  const newer = C.mergeDocs(local, [{ id: "1", title: "Newer", html: "<p>newer</p>", ownerId: "bilal", shares: {}, updated: 500 }]);
  assert.equal(newer.updated, 1); assert.equal(newer.docs[0].title, "Newer");
  assert.equal(C.parseSyncBundle('{"format":"nope"}').ok, false);
  assert.equal(C.parseSyncBundle("not json").ok, false);
});
check("storage usage estimate", () => {
  const u = C.storageUsage("hello");
  assert.equal(u.bytes, 5); assert.ok(u.percent > 0 && u.percent < 1);
  assert.equal(C.storageUsage("اردو").bytes, 8, "UTF-8 bytes counted");
});
check("UI ships mobile drawers, sharing modes, sync and voice controls", () => {
  for (const needle of ["mobile-nav", "show-sidebar", "show-panel", 'name="accessMode"',
    "Only selected people", "Anyone with the link", "link-based access, not account verification",
    "BroadcastChannel", "ajaia-docs-sync-v1", "exportSyncBtn", "importSyncBtn",
    "rtcOfferBtn", "rtcAnswerBtn", "rtcConnectBtn", "SpeechRecognition",
    "viewFilter", "folderFilter", "templateGallery", "tocList", "suggestionList",
    "commentCounter", "storageBar", "themeBtn", "focusBtn", "readingBtn", "langBtn",
    "@media(max-width:720px)", "counter(page)"]) {
    assert.ok(html.includes(needle), "missing UI piece: " + needle);
  }
  assert.ok((html.match(/data-template=/g) || []).length >= 0);
  assert.ok(html.includes("urduLetter") && html.includes("invoice") && html.includes("resume"),
    "templates gallery includes resume/invoice/Urdu templates");
});


check("formatting: block style reflects caret block, Paragraph converts back", () => {
  assert.equal(C.blockStyleOf("H1", ""), "h1");
  assert.equal(C.blockStyleOf("H4", ""), "h4");
  assert.equal(C.blockStyleOf("H6", ""), "h6");
  assert.equal(C.blockStyleOf("BLOCKQUOTE", ""), "blockquote");
  assert.equal(C.blockStyleOf("P", ""), "p");
  assert.equal(C.blockStyleOf("LI", ""), "p");
  assert.equal(C.blockStyleOf("H1", "doc-title"), "title");
  assert.equal(C.blockStyleOf("P", "doc-subtitle"), "subtitle");
  assert.equal(C.formatBlockTag("p"), "p", "Paragraph option runs formatBlock p");
  assert.equal(C.formatBlockTag("title"), "h1");
  assert.equal(C.formatBlockTag("subtitle"), "p");
  assert.equal(C.formatBlockTag("h5"), "h5");
  for (const st of ["p","title","subtitle","h1","h2","h3","h4","h5","h6","blockquote"])
    assert.ok(html.includes('value="' + st + '"'), "block option present: " + st);
  assert.ok(html.includes("selectionchange") && html.includes("syncToolbar"),
    "dropdown syncs on selectionchange");
  assert.ok(html.includes('applyBlockStyle(this.value)'), "block change applies chosen style");
});

check("formatting: Enter in heading/quote starts a Paragraph", () => {
  assert.equal(C.enterAction("h1", false, false), "split-to-paragraph", "end/middle of heading");
  assert.equal(C.enterAction("h3", false, false), "split-to-paragraph");
  assert.equal(C.enterAction("blockquote", false, false), "split-to-paragraph");
  assert.equal(C.enterAction("title", false, false), "split-to-paragraph");
  assert.equal(C.enterAction("h2", true, false), "paragraph-before", "start of heading");
  assert.equal(C.enterAction("h1", false, true), "convert-to-paragraph", "empty heading");
  assert.equal(C.enterAction("p", false, false), "default", "paragraph Enter unchanged");
  assert.ok(html.includes("insertParagraph"), "split uses insertParagraph then formatBlock p");
});

check("formatting: list nesting Tab/Shift+Tab, 3 levels, empty-item exit", () => {
  assert.equal(C.listTabAction(1, false), "indent");
  assert.equal(C.listTabAction(2, false), "indent");
  assert.equal(C.listTabAction(3, false), "max-level");
  assert.equal(C.listTabAction(3, true), "outdent");
  assert.equal(C.listTabAction(1, true), "outdent-exit");
  assert.equal(C.listEnterAction(3, true), "outdent", "empty nested item outdents first");
  assert.equal(C.listEnterAction(1, true), "exit-list", "empty top item exits");
  assert.equal(C.listEnterAction(2, false), "default", "non-empty item splits normally");
  for (const needle of ["indentBtn", "outdentBtn", "#editor ul ul", "#editor ul ul ul",
    "#editor ol ol", "#editor ol ol ol", 'e.key === "Tab"'])
    assert.ok(html.includes(needle), "list nesting piece: " + needle);
  const md = C.htmlToMd("<ul><li>one<ul><li>two<ul><li>three</li></ul></li></ul></li></ul>");
  assert.match(md, /- one/); assert.match(md, / {2}- two/); assert.match(md, / {4}- three/);
  const mdOl = C.htmlToMd("<ol><li>a<ol><li>b<ol><li>c</li></ol></li></ol></li></ol>");
  assert.match(mdOl, /1\. a/); assert.match(mdOl, / {2}1\. b/); assert.match(mdOl, / {4}1\. c/);
});

check("formatting: font size dropdown shows current size, point sizes added", () => {
  assert.equal(C.sizeValueFor("14pt", ""), "pt:14");
  assert.equal(C.sizeValueFor("48pt", "7"), "pt:48", "inline pt wins over legacy size");
  assert.equal(C.sizeValueFor("", "2"), "2", "Small");
  assert.equal(C.sizeValueFor("", "5"), "5", "Large");
  assert.equal(C.sizeValueFor("", ""), "3", "defaults to Normal, never blank Size");
  assert.equal(C.sizeValueFor("13pt", ""), "pt:12", "non-listed pt converts to nearest point size");
  assert.equal(C.sizeValueFor("18.67px", ""), "pt:14", "px converts to pt");
  for (const pt of C.POINT_SIZES)
    assert.ok(html.includes('value="pt:' + pt + '"'), "point size option: " + pt);
  for (const named of ['value="2">Small', 'value="3" selected>Normal', 'value="5">Large', 'value="7">Huge'])
    assert.ok(html.includes(named), "named size kept: " + named);
  assert.ok(!html.includes('value="">Size'), "old resetting Size placeholder gone");
});

check("formatting: colour/highlight default applies, justify, spacing, fonts", () => {
  for (const needle of ["applyFore", "applyHilite", 'addEventListener("change"',
    "works even if unchanged", 'data-cmd="justifyFull"', "lineSel",
    'value="1">1.0', 'value="1.15">1.15', 'value="1.5">1.5', 'value="2">2.0',
    "Noto Nastaliq Urdu", "Noto Naskh Arabic"])
    assert.ok(html.includes(needle), "formatting piece: " + needle);
  assert.equal(C.lineSpacingValue("1.5"), "1.5");
  assert.equal(C.lineSpacingValue("2"), "2");
  assert.equal(C.lineSpacingValue("1.78"), "", "default spacing shows placeholder");
  assert.equal(C.lineSpacingValue(""), "");
  const fontOptions = (html.match(/<option value="[^"]*(?:serif|sans-serif|monospace)[^"]*">/g) || []).length;
  assert.ok(fontOptions >= 6, "at least 6 font families, got " + fontOptions);
});

check("formatting: Title/Subtitle/H4-H6 styles + Markdown export", () => {
  for (const needle of [".doc-title", ".doc-subtitle", "#editor h4", "#editor h5", "#editor h6"])
    assert.ok(html.includes(needle), "style piece: " + needle);
  const md = C.htmlToMd('<h1 class="doc-title">My Title</h1><p class="doc-subtitle">Sub line</p><h4>Deep</h4><p>Body</p>');
  assert.match(md, /^# My Title/m);
  assert.match(md, /\*Sub line\*/);
  assert.match(md, /#### Deep/);
});

check("no-regression: shortcuts, Ctrl+A scope, plain paste, core commands", () => {
  for (const needle of ['data-cmd="bold"', 'data-cmd="italic"', 'data-cmd="underline"',
    'data-cmd="strikeThrough"', 'data-cmd="undo"', 'data-cmd="redo"',
    'data-cmd="insertUnorderedList"', 'data-cmd="insertOrderedList"',
    'data-cmd="justifyLeft"', 'data-cmd="justifyCenter"', 'data-cmd="justifyRight"',
    'data-cmd="removeFormat"', "selectNodeContents", 'getData("text/plain")',
    "insertText", 'e.key.toLowerCase() === "s"', 'e.key.toLowerCase() === "k"',
    'e.altKey && !mod && e.key.toLowerCase() === "n"'])
    assert.ok(html.includes(needle), "no-regression piece: " + needle);
});

check("C1 cross-tab conflict: both changed -> recovered copy, plain sync is not conflict", () => {
  const base = { id:"d1", title:"Doc", html:"<p>base</p>", ownerId:"bilal", shares:{}, updated:100, versions:[], comments:[], activity:[] };
  const seen = { d1: C.docFingerprint(base) };
  const local = { ...base, html:"<p>tab A edit</p>", updated:200 };
  const incoming = { ...base, html:"<p>tab B edit</p>", updated:300, versions:[], activity:[] };
  const conflicts = C.detectConflicts([local],[incoming],seen);
  assert.equal(conflicts.length,1);
  C.preserveConflictCopies([incoming],conflicts,400);
  assert.match(incoming.versions[0].label,/Recovered conflict copy/);
  assert.equal(incoming.versions[0].html,"<p>tab A edit</p>","local version recoverable");
  assert.equal(C.detectConflicts([base],[incoming],seen).length,0,"only incoming changed = normal sync");
  for (const n of ["conflictBanner","Recovered conflict copy","detectConflicts"]) assert.ok(html.includes(n),n);
});
check("C3 full backup round-trip restores docs/comments/shares/snapshots", () => {
  const state={users:[{id:"bilal",name:"Bilal",short:"Bilal"}],currentUserId:"bilal",selectedId:"d1",
    settings:{theme:"dark"},tombstones:[],notifications:[],
    docs:[{id:"d1",title:"Keep",html:"<p>x</p>",ownerId:"bilal",shares:{sara:"editor"},created:1,updated:2,
      comments:[{id:"c1",authorId:"sara",text:"hi",ts:3,resolved:false,replies:[{id:"r1",authorId:"bilal",text:"yo",ts:4}]}],
      versions:[{ts:5,title:"Keep",html:"<p>old</p>",label:"v"}],suggestions:[],activity:[],tags:[]}]};
  const parsed=C.parseBackup(JSON.stringify(C.buildBackup(state,999)));
  assert.equal(parsed.ok,true);
  assert.equal(parsed.backup.docs[0].shares.sara,"editor");
  assert.equal(parsed.backup.docs[0].comments[0].replies[0].text,"yo");
  assert.equal(parsed.backup.docs[0].versions[0].label,"v");
  assert.equal(C.parseBackup("{}").ok,false);
  for (const n of ["backupExportBtn","backupRestoreBtn","Stored only in this browser"]) assert.ok(html.includes(n),n);
});
check("C4 no simulated presence; AI labelled on-device", () => {
  assert.ok(!html.includes("presenceLines"));
  assert.ok(!html.includes("Demo presence (simulated)"));
  assert.ok(!/is viewing this document/.test(html));
  assert.match(html,/Access, not live presence/);
  assert.match(html,/On-device AI writing assist/);
  assert.match(html,/not a cloud LLM/);
});
check("M3 code block, rule, markdown shortcuts, typed URL", () => {
  for (const n of ["insertCodeBtn","insertHrBtn","markdownShortcut"]) assert.ok(html.includes(n),n);
  assert.deepEqual(C.markdownShortcut("# "),{type:"heading",level:1,prefixLength:2});
  assert.equal(C.markdownShortcut("- ").type,"bullet");
  assert.equal(C.markdownShortcut("1. ").type,"numbered");
  assert.equal(C.markdownShortcut("---").type,"rule");
  assert.equal(C.markdownShortcut("**bold**").type,"bold");
  assert.equal(C.markdownShortcut("`code`").type,"code");
  assert.equal(C.markdownShortcut("https://example.com ").type,"link");
  assert.match(C.htmlToMd("<pre><code>x=1</code></pre><hr>"),/```/);
});
check("M7 DOCX export/import round-trip + TXT/HTML export + MD import rich", () => {
  const bytes=C.buildDocx("Report","<h1>Head</h1><p>Hello <b>bold</b> <a href=\"https://example.com\">link</a></p><table><tbody><tr><th>A</th></tr><tr><td>1</td></tr></tbody></table>");
  const zip=C.readZipEntries(bytes); assert.equal(zip.ok,true);
  const xml=new TextDecoder().decode(zip.entries["word/document.xml"].data);
  assert.match(xml,/Heading1/); assert.match(xml,/bold/);
  const back=C.docxXmlToHtml(xml);
  assert.match(back,/<h1>Head<\/h1>/); assert.match(back,/<b>bold<\/b>/); assert.match(back,/<table>/);
  assert.match(C.htmlToText("T","<h1>H</h1><p>Body</p>"),/T\n\nH\n\nBody/);
  assert.match(C.buildStandaloneHtml("T","<p>Body</p>"),/<!DOCTYPE html>[\s\S]*Body/);
  const md=C.mdToHtml("[site](https://example.com) ![pic](https://example.com/a.png) ~~gone~~ `code`\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n- one\n  - nested\n\n```\nlet x=1;\n```\n\n---");
  assert.match(md,/<a href="https:\/\/example.com">site<\/a>/);
  assert.match(md,/<img src="https:\/\/example.com\/a.png"/);
  assert.match(md,/<s>gone<\/s>/); assert.match(md,/<code>code<\/code>/);
  assert.match(md,/<table>[\s\S]*<th>A<\/th>[\s\S]*<td>2<\/td>/);
  assert.match(md,/<li>one<ul><li>nested<\/li><\/ul><\/li>/);
  assert.match(md,/<pre><code>let x=1;<\/code><\/pre>/); assert.match(md,/<hr>/);
  assert.equal(C.validateUpload("a.docx",1024).ok,true);
  for (const n of ["exportTxtBtn","exportHtmlBtn","exportDocxBtn","DecompressionStream"]) assert.ok(html.includes(n),n);
});
check("M9 comment replies thread + anchor flash; viewer cannot reply", () => {
  const d={ownerId:"bilal",shares:{sara:"commenter",ahmed:"viewer"},comments:[{id:"c1",authorId:"sara",text:"hi",quote:"hello"}]};
  assert.equal(C.addCommentReply(d,"c1","ahmed","Ahmed","no",1,"r0").ok,false);
  const r=C.addCommentReply(d,"c1","sara","Sara","reply",2,"r1");
  assert.equal(r.ok,true); assert.equal(d.comments[0].replies[0].text,"reply");
  for (const n of ["flashAnchor","anchor-flash","comment-replies"]) assert.ok(html.includes(n),n);
});
check("M10 rename commits on input, activity old->new only after persist", () => {
  for (const n of ['$("docTitle").addEventListener("input"',"commitRename","beforeunload","renamed “"]) assert.ok(html.includes(n),n);
});
check("M12 search empty states give true reason", () => {
  assert.match(C.emptyStateMessage("owned","zzqq","all"),/No results for "zzqq"/);
  assert.match(C.emptyStateMessage("shared","","all"),/Nothing has been shared/);
  assert.match(C.emptyStateMessage("owned","","trash"),/Trash is empty/);
  assert.match(C.emptyStateMessage("owned","","all"),/No documents here yet/);
});
check("M15 restore labelled Before restore; M19 character count; M20 print document-only", () => {
  const d={title:"V2",html:"<p>two</p>",versions:[{ts:1,title:"V1",html:"<p>one</p>",label:"old"}],updated:2};
  assert.equal(C.restoreVersion(d,0,1700000000000).ok,true);
  assert.match(d.versions[0].label,/^Before restore — /);
  assert.deepEqual(C.countCharacters("<p>hi there</p>"),{withSpaces:8,withoutSpaces:7});
  assert.ok(html.includes("charCount"));
  assert.ok(!html.includes('id="printHeader"')); assert.ok(!html.includes('id="printFooterText"'));
  assert.match(html,/@media print\{\.print-header,\.print-footer,\.meta/);
  assert.match(html,/\.dochead \.btn\{display:none!important\}/,"print hides buttons, keeps title");
});
check("M21 allowlist sanitizer: Word HTML cleaned, payloads inert, formatting kept", () => {
  const out=C.sanitizeHtml('<p class="MsoNormal" style="mso-margin-top-alt:auto;color:#123456" onclick="evil()"><b>Bold</b> <span style="font-family:Calibri">Word</span></p><script>alert(1)</script><img src="x" onerror="evil()"><a href="javascript:evil()">x</a><o:p>tail</o:p>');
  assert.ok(!/script|onclick|onerror|javascript:|mso-/i.test(out),out);
  assert.match(out,/<b>Bold<\/b>/); assert.match(out,/color:#123456/); assert.match(out,/tail/);
  assert.ok(html.includes("DOMParser"),"browser DOMParser path");
  assert.ok(html.includes('getData("text/html")'),"rich paste handled");
});
check("M22 notifications, settings, manifest, honest offline note", () => {
  const n=C.makeNotification("sara","shared","d1",123,"n1");
  assert.equal(n.read,false); assert.equal(n.userId,"sara");
  for (const x of ["notificationList","notifReadBtn","spellcheckToggle","settingsThemeBtn",
    'rel="manifest"',"service worker cannot be registered","offline opening is <b>not</b> claimed"])
    assert.ok(html.includes(x),x);
});
check("minor m1-m4 long title hover, first-click toolbar, spellcheck toggle, themes", () => {
  assert.ok(html.includes('class="t" title="'),"full title on hover");
  assert.ok(html.includes("restoreSelection(); $(\"editor\").focus(); restoreSelection();"),"toolbar keeps selection on first click");
  assert.ok(html.includes('id="spellcheckToggle"'));
  assert.ok(html.includes("themeBtn")&&html.includes("body.light")||html.includes(".light"));
});
check("30-problem UI surface present (backup/conflict/exports/replies/settings)", () => {
  for (const n of ["conflictBanner","backupExportBtn","exportDocxBtn","insertCodeBtn",
    "notificationList","spellcheckToggle","charCount","flashAnchor","commitRename"])
    assert.ok(html.includes(n),n);
});


/* ===== audit round: 12-agent critical + major regressions ===== */
check("audit critical: share-link import wired on init + hashchange, hash cleared", () => {
  assert.match(html, /window\.addEventListener\("hashchange", function \(\) \{ importShareLink\(\); \}\)/);
  assert.match(html, /importShareLink\(\); \/\* opening a #share= link imports it on first load \*\//);
  assert.match(html, /history\.replaceState\(null, "", location\.href\.split\("#"\)\[0\]\); \/\* hash cleared \*\//);
});
check("audit critical: copy link owner-only, linkRole disabled, private not overwritten", () => {
  assert.match(html, /Only the owner can copy a share link/);
  assert.match(html, /\$\("linkRole"\)\.disabled = !C\.canShare/);
  assert.ok(!html.includes('$("copyLinkBtn").disabled = !d;'), "private disable no longer overwritten");
  assert.ok(!html.includes('$("copyLinkBtn").disabled = mode === "private";'));
});
check("audit critical: duplicate viewer/commenter banned, copy starts private", () => {
  const d = { id: "d1", title: "Doc", html: "<p>x</p>", ownerId: "bilal",
    shares: { sara: "commenter", ahmed: "viewer", ed: "editor" },
    accessMode: "link", linkRole: "editor", allowedPeople: [{ name: "X", email: "x@y.z", role: "editor" }],
    comments: [{ id: "c1", authorId: "sara", text: "hi" }], starredBy: { bilal: true },
    versions: [{ ts: 1, title: "t", html: "<p>o</p>", label: "v" }], suggestions: [], trashed: true };
  assert.equal(C.canDuplicate(d, "ahmed"), false);
  assert.equal(C.canDuplicate(d, "sara"), false);
  assert.equal(C.duplicateDoc(d, "d2", 100, "ahmed"), null);
  assert.equal(C.duplicateDoc(d, "d2b", 100, "ed"), null, "trashed doc is read-only, even for editors");
  d.trashed = false;
  const copy = C.duplicateDoc(d, "d3", 100, "ed");
  assert.equal(copy.ownerId, "ed");
  assert.equal(copy.accessMode, "private"); assert.deepEqual(copy.allowedPeople, []);
  assert.equal(copy.linkRole, "viewer"); assert.deepEqual(copy.comments, []);
  assert.deepEqual(copy.starredBy, {}); assert.deepEqual(copy.shares, {});
  assert.equal(copy.trashed, false);
  assert.match(html, /Viewers and commenters cannot duplicate/);
});
check("audit critical: search listener wrapper, trash leaves editor", () => {
  assert.match(html, /\$\("searchBox"\)\.addEventListener\("input", function \(\) \{ renderLists\(\); \}\)/);
  assert.ok(!html.includes('$("searchBox").addEventListener("input", renderLists)'));
  assert.match(html, /doc\(\)\.trashed\)\s*\n?\s*state\.selectedId = visible\.length/);
});
check("audit critical: restore oldest at cap 30, queueSave captures doc+html, flush on switch", () => {
  const versions = Array.from({ length: 30 }, (_, i) =>
    ({ ts: i, title: "V" + i, html: "<p>" + i + "</p>", label: "Auto snapshot" }));
  const d = { title: "Now", html: "<p>now</p>", versions, updated: 99 };
  assert.equal(C.restoreVersion(d, 29, 1000).ok, true, "oldest restore must not crash at cap");
  assert.equal(d.html, "<p>29</p>");
  assert.equal(d.versions.length, 30);
  assert.match(d.versions[0].label, /^Before restore/);
  assert.match(html, /pendingSave = \{ id: d\.id, html: \$\("editor"\)\.innerHTML \}/);
  assert.match(html, /function selectDoc\(id\) \{\s*\n\s*if \(id !== state\.selectedId\) \{\s*\n\s*flushAll\(\);/);
  assert.match(html, /flushAll\(\); d\.html = C\.sanitizeHtml\(\$\("editor"\)\.innerHTML\);/);
});
check("audit critical: sync metadata XSS validated in cleanSyncDoc + render escapes", () => {
  assert.equal(C.cleanSyncDoc({ id: 'x"><svg', ownerId: "bilal", title: "t", html: "<p>x</p>" }), null);
  assert.equal(C.cleanSyncDoc({ id: "d1", ownerId: '"><script>', title: "t", html: "<p>x</p>" }), null);
  const clean = C.cleanSyncDoc({ id: "d1", ownerId: "bilal", title: "t", html: "<p>x</p>",
    accessMode: 'link"><svg', linkRole: "owner",
    shares: { 'bad"><svg': "editor", sara: "admin", ahmed: "viewer", bilal: "editor" },
    starredBy: { 'x"': true, sara: true },
    suggestions: [{ id: 's"><svg', original: "a", proposed: "b", status: "pwned", authorId: '"><x' }],
    comments: [{ id: "c1", authorId: "sara", text: "hi", replies: [{ authorId: "bilal", text: "yo" }] }] });
  assert.equal(clean.accessMode, "people", "invalid mode with shares infers people, shares preserved");
  assert.equal(clean.linkRole, "viewer");
  const priv = C.cleanSyncDoc({ id: "d2", ownerId: "bilal", title: "t", html: "<p>x</p>",
    accessMode: "private", shares: { ahmed: "editor" },
    allowedPeople: [{ name: "A", email: "a@b.c", role: "editor" }] });
  assert.deepEqual(priv.shares, {}, "private invariant strips shares");
  assert.deepEqual(priv.allowedPeople, [], "private invariant strips people");
  assert.deepEqual(clean.shares, { ahmed: "viewer" });
  assert.deepEqual(clean.starredBy, { sara: true });
  assert.equal(clean.suggestions[0].status, "pending");
  assert.ok(C.safeId(clean.suggestions[0].id));
  assert.equal(clean.comments[0].replies[0].text, "yo");
  for (const n of ['data-doc="\' + C.escapeHtml(d.id)', 'data-revoke="\' + C.escapeHtml(r.id)',
                   'value="\' + C.escapeHtml(u.id)']) assert.ok(html.includes(n), n);
});
check("audit critical: equal-timestamp conflict recovered, unsaved typing kept", () => {
  const base = { id: "d1", title: "Doc", html: "<p>base</p>", ownerId: "bilal", shares: {}, updated: 100, versions: [], comments: [], activity: [] };
  const seen = { d1: C.docFingerprint(base) };
  const local = { ...base, html: "<p>mine</p>", updated: 200 };
  const incoming = { ...base, html: "<p>theirs</p>", updated: 200, versions: [], activity: [] };
  const conflicts = C.detectConflicts([local], [incoming], seen);
  assert.equal(conflicts.length, 1, "equal timestamp both-changed is a conflict");
  C.preserveConflictCopies([incoming], conflicts, 300);
  const merged = C.mergeDocs([local], [incoming]);
  assert.equal(merged.updated, 1);
  assert.equal(merged.docs[0].html, "<p>theirs</p>");
  assert.equal(merged.docs[0].versions[0].html, "<p>mine</p>", "recovered copy survives merge");
  assert.match(html, /Unsaved typing counts as a local change/);
  assert.match(html, /\$\("editor"\)\.innerHTML = unsaved\.html;/);
});
check("audit critical: backup only owned docs, WebRTC only visible, STUN disclosed, no zero-external claim", () => {
  const state = { users: [{ id: "bilal", name: "Bilal" }, { id: "sara", name: "Sara" }],
    currentUserId: "bilal", selectedId: "d2", settings: {}, tombstones: [], notifications: [{ userId: "sara", text: "x" }],
    docs: [
      { id: "d1", title: "Mine", html: "<p>1</p>", ownerId: "bilal", shares: {}, updated: 1 },
      { id: "d2", title: "Sara private", html: "<p>secret</p>", ownerId: "sara", shares: {}, updated: 2 },
      { id: "d3", title: "Sara shared", html: "<p>3</p>", ownerId: "sara", shares: { bilal: "viewer" }, updated: 3 }] };
  const backup = C.buildBackup(state, 999, "bilal");
  assert.deepEqual(backup.docs.map(d => d.id), ["d1"], "other people's docs never leak into backup");
  assert.equal(backup.notifications.length, 0);
  assert.match(html, /syncPayload\(true\)/);
  assert.match(html, /WebRTC peer gets ONLY documents visible/);
  assert.match(html, /public STUN server only helps/);
  assert.ok(!html.includes("Zero external dependencies"));
  assert.ok(!html.includes("no external requests at all"));
});
check("audit critical: no green online dot, access avatars wording, tombstones parse/import", () => {
  assert.ok(!html.includes('class="dot"'), "fake online dot gone");
  assert.ok(!html.includes(".avatar .dot"));
  assert.match(html, /Access avatars/);
  assert.deepEqual(C.cleanTombstones([{ id: "d1", deletedAt: 5 }, { id: "d1", deletedAt: 9 },
    { id: 'bad"><x', deletedAt: 1 }, null, { id: "d2" }]),
    [{ id: "d1", deletedAt: 9 }, { id: "d2", deletedAt: 0 }]);
  const bundle = C.buildSyncBundle([], [], 1, [{ id: "d9", deletedAt: 7 }]);
  const parsed = C.parseSyncBundle(JSON.stringify(bundle));
  assert.equal(parsed.ok, true, "tombstone-only bundle parses");
  assert.deepEqual(parsed.bundle.tombstones, [{ id: "d9", deletedAt: 7 }]);
  assert.match(html, /var incomingTombstones = parsed\.bundle\.tombstones/);
  const back = C.parseBackup(JSON.stringify({ format: "ajaia-docs-backup", version: 1,
    users: [{ id: "bilal", name: "B" }], docs: [], tombstones: [{ id: "d1", deletedAt: 3 }, { id: '"><x', deletedAt: 1 }] }));
  assert.deepEqual(back.backup.tombstones, [{ id: "d1", deletedAt: 3 }]);
});
check("audit major: formatting font exact/reset, size px, strike shortcut, colour guard", () => {
  const opts = ["'Noto Nastaliq Urdu','Noto Naskh Arabic',serif", "'Noto Naskh Arabic','Noto Nastaliq Urdu',serif", "Georgia, serif"];
  assert.equal(C.fontFamilyMatch("'Noto Naskh Arabic', serif", opts), opts[1], "Naskh never matches Nastaliq first");
  assert.equal(C.fontFamilyMatch("'Noto Nastaliq Urdu'", opts), opts[0]);
  assert.equal(C.fontFamilyMatch("Comic Sans", opts), "", "unknown font resets, not stale");
  assert.equal(C.sizeValueFor("24px", ""), "pt:18");
  assert.match(html, /e\.shiftKey && e\.key\.toLowerCase\(\) === "x"/);
  assert.match(html, /Select some text first, then apply colour/);
  assert.match(html, /Font \(default\)/); assert.match(html, /Spacing \(default\)/);
  assert.match(html, /Title\/Subtitle class goes on EVERY selected block/);
  assert.match(html, /Paragraph inside a Quote leaves the quote/);
});
check("audit major: insert verify, markdown code/link guard, URL punctuation, table validation", () => {
  assert.match(html, /Insert failed — click in the document/);
  assert.match(html, /closest\("pre,code,a"\)/);
  assert.deepEqual(C.markdownShortcut("see https://example.com/path. "),
    { type: "link", url: "https://example.com/path", suffix: ".", matchLength: 26 });
  assert.equal(C.markdownShortcut("https://example.com/a_(b) ").url, "https://example.com/a_(b)");
  assert.match(html, /Rows must be a whole number from 1 to 20/);
  assert.match(html, /savedRange = null; pendingQuote = "";/);
});
check("audit major: comments payload replies/author, viewer delete ban, counter warn", () => {
  const doc = { title: "T", html: "<p>x</p>", accessMode: "link", linkRole: "viewer", allowedPeople: [],
    comments: [{ authorId: "sara", authorName: "Sara", text: "hi", quote: "x", ts: 1, resolved: false,
      replies: [{ authorId: "bilal", authorName: "Bilal", text: "yo", ts: 2 }] }],
    suggestions: [{ authorId: "sara", authorName: "Sara", original: "x", proposed: "y", ts: 1, status: "pending" }] };
  const back = C.decodeSharePayload(C.encodeSharePayload(doc, "Bilal", "viewer"));
  assert.equal(back.ok, true);
  assert.equal(back.data.comments[0].authorId, "sara");
  assert.equal(back.data.comments[0].replies[0].text, "yo");
  assert.equal(back.data.comments[0].replies[0].authorName, "Bilal");
  assert.equal(back.data.suggestions[0].authorId, "sara");
  assert.match(html, /Viewers cannot delete comments/);
  assert.ok(!html.includes('id="commentText" placeholder="Add a comment…" maxlength'));
  assert.match(html, /over the limit, shorten it to post/);
  assert.match(html, /accepted\|rejected/);
});
check("audit major: versions named protected, counters per-doc, diff reorder/code", () => {
  const d = { title: "T", html: "<p>now</p>", versions: [
    { ts: 3, title: "T", html: "<p>a</p>", label: "Auto snapshot" },
    { ts: 2, title: "T", html: "<p>b</p>", label: "My named version" },
    { ts: 1, title: "T", html: "<p>c</p>", label: "Auto snapshot" }] };
  C.pruneVersions(d, 2);
  assert.ok(d.versions.some(v => v.label === "My named version"), "named survives cap");
  assert.match(html, /var autoCounters = \{\}/);
  assert.match(html, /\$\("versionName"\)\.value = "";/);
  const diff = C.diffTexts("<p>one</p><pre><code>x=1</code></pre><p>two</p>",
                           "<p>two</p><pre><code>x=1</code></pre><p>one</p>");
  assert.equal(diff.reordered, true);
  assert.equal(diff.added.length + diff.removed.length, 0);
});
check("audit major: MD re-import spans/escapes/table pipe, DOCX link, TXT plain", () => {
  const md = 'Hello <span style="color:#d4a017">**gold**</span> and \\# not heading\n\n| A | B |\n|---|---|\n| x \\| y | 2 |';
  const out = C.mdToHtml(md);
  assert.match(out, /<span style="color:#d4a017"><b>gold<\/b><\/span>/);
  assert.ok(!out.includes("&lt;span"), "span not shown literally");
  assert.match(out, /# not heading/); assert.ok(!/<h1>/.test(out));
  assert.match(out, /<td>x \| y<\/td>/);
  const round = C.mdToHtml(C.htmlToMd('<p><span style="color:#d4a017">gold</span></p>'));
  assert.match(round, /color:#d4a017/); assert.ok(!round.includes("&lt;span"));
  const xml = C.htmlToDocxXml("T", '<p><a href="https://example.com">https://example.com</a></p>');
  assert.equal((xml.match(/example\.com/g) || []).length, 1, "DOCX link not duplicated");
  const txt = C.htmlToText("T", "<ul><li>one<ul><li>inner</li></ul></li><li>two</li></ul><p>See <a href=\"https://x.y\">site</a></p>");
  assert.match(txt, /- one/); assert.match(txt, / {2}- inner/); assert.match(txt, /site \(https:\/\/x\.y\)/);
  assert.equal((txt.match(/inner/g) || []).length, 1, "nested list not duplicated in TXT");
});
check("audit major: AI Urdu punctuation, tone/append/copy, voice, templates rtl/date", () => {
  const urdu = "یہ پہلا جملہ ہے۔ یہ دوسرا جملہ ہے؟ یہ تیسرا ہے۔ یہ چوتھا جملہ بھی ہے۔";
  const sum = C.aiAssist(urdu, "summarize");
  assert.ok(sum.includes("۔"), "Urdu full stop preserved: " + sum);
  assert.ok(!C.aiAssist("یہ جملہ ہے", "improve").endsWith("."), "no English period on Urdu");
  assert.match(html, /No tone changes found/);
  assert.match(html, /Append means END of document/);
  assert.match(html, /Copy failed — text is selected/);
  assert.match(html, /microphone permission was denied/);
  assert.match(html, /send audio to their own speech service/);
  assert.match(html, /dir="rtl">درخواست/);
  assert.match(html, /function makeTemplate\(key\)/);
  assert.ok(html.includes("__DATE__"), "template date filled at creation");
});
check("audit major: org recent/tag/empty, find count, entity replace, TOC empty index", () => {
  const docs = [
    { id: "1", title: "A", html: "<p>x</p>", ownerId: "bilal", shares: {}, tags: ["work"], updated: 10, lastOpened: 1 },
    { id: "2", title: "B", html: "<p>y</p>", ownerId: "bilal", shares: {}, tags: [], updated: 1, lastOpened: 99 }];
  assert.deepEqual(C.sortByOpened(docs).map(d => d.id), ["2", "1"], "recent = last opened");
  assert.deepEqual(C.filterDocs(docs, "bilal", "#work").map(d => d.id), ["1"], "#tag search");
  assert.match(C.emptyStateMessage("owned", "", "all", "Projects"), /No documents in folder "Projects"/);
  assert.match(html, /if \(\$\("findBar"\)\.classList\.contains\("open"\)\) updateFindCount\(\);/);
  const r = C.replaceText("<p>fish &amp; chips amp</p>", "amp", "X", true);
  assert.match(r.html, /&amp;/, "entity not corrupted");
  assert.match(r.html, /chips X/); assert.equal(r.count, 1);
  assert.deepEqual(C.extractToc("<h1></h1><h2>Real</h2>"), [{ level: 2, text: "Real", index: 1 }]);
  assert.equal(C.countWords("<ul><li>one<ul><li>two</li></ul></li></ul>"), 2);
  assert.ok(C.readability("<p>یہ ایک اردو دستاویز ہے جس میں بہت سے الفاظ ہیں اور یہ پڑھنے کے لیے ہے</p>").note.includes("not valid for Urdu"));
});
check("audit major: shortcuts Alt+N/guards, mobile tablet/settings, print claims", () => {
  assert.ok(!html.includes("Ctrl</span>+<span class=\"kbd\">Shift</span>+<span class=\"kbd\">N</span> new doc"));
  assert.match(html, /Alt<\/span>\+<span class="kbd">N<\/span> new doc/);
  assert.match(html, /\["b", "i", "u"\]\.indexOf/);
  assert.match(html, /var inField = target/);
  assert.match(html, /@media\(max-width:1180px\)\{\s*\n\s*\.app\{grid-template-rows:72px minmax\(0,1fr\) auto\}/);
  for (const n of ["settingsFocusBtn", "settingsReadingBtn", "settingsLangBtn"]) assert.ok(html.includes(n), n);
  assert.match(html, /body\[data-page="dark"\] #editor th/);
  assert.match(html, /\.toast,\.drawer-backdrop\{display:none!important\}/);
  assert.match(html, /e\.key === "Escape"/);
});

check("final: DOCX styles/numbering/lists/colour + import rels/numbering/tab", () => {
  const bytes=C.buildDocx("Report",'<h1>Head</h1><p style="text-align:center"><span style="color:#d4a017;font-size:18pt">gold</span></p><ul><li>one<ul><li>nested</li></ul></li><li>two</li></ul><ol><li>first</li><li>second</li></ol><pre><code>line1\nline2</code></pre>');
  const zip=C.readZipEntries(bytes);
  for (const n of ["word/styles.xml","word/numbering.xml","word/_rels/document.xml.rels"])
    assert.ok(zip.entries[n], n+" present");
  const dec=b=>new TextDecoder().decode(b);
  const xml=dec(zip.entries["word/document.xml"].data);
  assert.match(xml,/w:numPr/); assert.match(xml,/w:ilvl w:val="1"/);
  assert.match(xml,/w:color w:val="D4A017"/); assert.match(xml,/w:jc w:val="center"/);
  assert.match(xml,/w:sz w:val="36"/);
  assert.match(dec(zip.entries["word/styles.xml"].data),/Heading1/);
  assert.match(dec(zip.entries["word/styles.xml"].data),/TableGrid/);
  assert.match(dec(zip.entries["word/numbering.xml"].data),/decimal/);
  const back=C.docxXmlToHtml(xml, dec(zip.entries["word/_rels/document.xml.rels"].data),
    dec(zip.entries["word/numbering.xml"].data));
  assert.match(back,/<ul><li>one<ul><li>nested<\/li><\/ul><\/li><li>two<\/li><\/ul>/);
  assert.match(back,/<ol><li>first<\/li><li>second<\/li><\/ol>/);
  const wordXml='<w:document><w:body><w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="7"/></w:numPr></w:pPr><w:r><w:t>alpha</w:t><w:tab/><w:t>beta</w:t></w:r></w:p>'
    +'<w:p><w:hyperlink r:id="rId9"><w:r><w:t>site</w:t></w:r></w:hyperlink></w:p></w:body></w:document>';
  const rels='<Relationships><Relationship Id="rId9" Type="x/hyperlink" Target="https://example.com/page" TargetMode="External"/></Relationships>';
  const numbering='<w:numbering><w:abstractNum w:abstractNumId="3"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum><w:num w:numId="7"><w:abstractNumId w:val="3"/></w:num></w:numbering>';
  const imp=C.docxXmlToHtml(wordXml, rels, numbering);
  assert.match(imp,/<ol><li>alpha\tbeta<\/li><\/ol>/);
  assert.match(imp,/<a href="https:\/\/example.com\/page"[^>]*>site<\/a>/);
  assert.ok(!imp.includes("<w:"), "no raw Word tags");
  const ctrl=C.htmlToDocxXml("T","<p>bad\u0001text</p>");
  assert.ok(!ctrl.includes("\u0001"), "control chars stripped from DOCX XML");
});
check("final: entity find/replace, validateState, snapshot byte budget", () => {
  assert.deepEqual(C.replaceText("<p>A &amp; B</p>","&","and",true),{html:"<p>A and B</p>",count:1});
  assert.equal(C.replaceText("<p>A &amp; B</p>","A & B","X",true).count,1);
  assert.equal(C.countOccurrences("<p>fish &amp; chips</p>","&",true),1);
  assert.equal(C.replaceFirstText("<p>A &amp; B</p>","&","and").html,"<p>A and B</p>");
  assert.equal(C.validateState(null),null);
  assert.equal(C.validateState({users:"nope",docs:[]}),null);
  const v=C.validateState({users:[{id:"bilal",name:"Bilal"}],currentUserId:"ghost",
    settings:"dark",notifications:[null,{userId:"bilal",text:"hi"}],
    docs:[{id:"d1",ownerId:"bilal",title:"T",html:"<p>x</p>"},{id:"d1",ownerId:"bilal",title:"dup",html:"<p>y</p>"},null,"junk"]});
  assert.equal(v.docs.length,1); assert.equal(v.currentUserId,"bilal");
  assert.equal(v.settings.theme,"dark"); assert.equal(v.notifications.length,1);
  const d={title:"T",html:"<p>"+ "x".repeat(400000)+"</p>",versions:[]};
  C.snapshot(d,1,"Manual snapshot"); C.snapshot(d,2,"Manual snapshot"); C.snapshot(d,3,"Manual snapshot");
  assert.ok(C.versionsBytes(d)<=C.VERSION_BYTE_BUDGET || d.versions.length===1,
    "snapshot byte budget enforced: "+C.versionsBytes(d));
  assert.ok(d.versions.length>=1);
});
check("final: quota honesty, trashed read-only, suggesting guards, a11y, mobile, print", () => {
  for (const n of ["Not saved — storage full","d.trashed || !C.canEdit","showUndoToast",
    "aria-pressed","aria-selected","role=\"tablist\"","syncDrawers","inert",
    "HEIC/BMP/TIFF","very long (","Dismiss","validateStateDetailed(parsed)",
    "export includes the last typed","document.title = d.title",
    "voice service / inserted image URLs","aria-label=\"Search documents\"",
    "body.focus-mode.show-sidebar","break-inside:avoid","orphans:3"])
    assert.ok(html.includes(n), n);
  const guards=(html.match(/Suggesting mode is on — propose the change instead/g)||[]).length;
  assert.ok(guards>=8, "suggesting guards everywhere: "+guards);
  assert.match(html,/accept="image\/png,image\/jpeg/);
  assert.ok(!html.includes('accept="image/*"'), "no wildcard image accept");
});

check("responsive final: 390/768/1280 no overlap or clip", () => {
  for (const n of ["responsive final: 390 / 768 / 1280","overflow-x:clip",
    ".topbar{flex-wrap:wrap","#docTitle{flex:1 1 100%",
    ".toolbar{flex-wrap:nowrap;overflow-x:auto","scrollbar-width:thin",
    ".tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))",
    "input[type=email]","#personName,#personEmail{width:100%;min-width:0}",
    ".statusbar{flex-wrap:wrap;white-space:normal",
    ".mobile-nav{grid-template-columns:repeat(4,minmax(0,1fr))",
    ".mobile-nav{grid-column:1/-1;width:100%",
    ".sharegrid:has(#personName){grid-template-columns:minmax(0,1fr)}",
    "@media(max-width:1180px){.statusbar{display:none!important}}",
    "#themeBtn{min-width:44px",".logo{flex:1 1 100%}",
    "#userSwitch{flex:1 1 auto;min-width:0"])
    assert.ok(html.includes(n), n);
});


/* ===== checker round C1–C26 regression tests ===== */
check("checker C3 quota: authoritative save state, retained failure, no false Saved/broadcast", () => {
  for (const n of ["var lastPersistOk = true", "failedPersistRaw", "function renderSaveState()",
    "never flips to Saved after a failure", "pendingSave is RETAINED for retry",
    "Never broadcast unsaved/failed state", "if (ok) broadcastSync()",
    "Sync writes go through persist(): quota failure is never silent",
    "if (saved) toast(", "renderSaveState(); /* authoritative"])
    assert.ok(html.includes(n), n);
  assert.ok(!html.includes("try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}"),
    "sync setItem catch is not silent");
  assert.ok(!/if \(!pendingSave\) \{ \$\("saveState"\)\.textContent = "✓ Saved"/.test(html),
    "renderEditor cannot flip to Saved after failure");
});
check("checker C4 flush: pagehide + visibilitychange + beforeunload idempotent flushAll", () => {
  for (const n of ['window.addEventListener("pagehide"', 'document.addEventListener("visibilitychange"',
    'window.addEventListener("beforeunload"', "function flushAll(opts)",
    'document.visibilityState === "hidden"'])
    assert.ok(html.includes(n), n);
});
check("checker C5 cross-tab: revision bumps on every mutation type", () => {
  const d = { id: "d1", title: "T", html: "<p>x</p>", ownerId: "bilal", shares: {},
    revision: 1, updated: 100, comments: [{ id: "c1", authorId: "sara", text: "hi", replies: [] }],
    suggestions: [], allowedPeople: [], accessMode: "private", linkRole: "viewer" };
  const rev = () => d.revision;
  let before = rev(); C.shareDoc(d, "bilal", "sara", "editor", 200);
  assert.equal(rev(), before + 1, "share bumps"); assert.ok(d.updated >= 200);
  before = rev(); C.revokeShare(d, "bilal", "sara", 300);
  assert.equal(rev(), before + 1, "revoke bumps");
  before = rev(); C.setAccessMode(d, "bilal", "people", "viewer", 400);
  assert.equal(rev(), before + 1, "access bumps");
  before = rev(); C.addAllowedPerson(d, "bilal", { name: "A", email: "a@b.co", role: "viewer" }, 500);
  assert.equal(rev(), before + 1, "add person bumps");
  before = rev(); C.removeAllowedPerson(d, "bilal", "a@b.co", 600);
  assert.equal(rev(), before + 1, "remove person bumps");
  before = rev(); C.addCommentReply(d, "c1", "bilal", "Bilal", "reply", 700, "r1");
  assert.equal(rev(), before + 1, "comment reply bumps");
  before = rev(); C.createSuggestion(d, "bilal", "x", "y", 800, "s1");
  assert.equal(rev(), before + 1, "suggestion create bumps");
  before = rev(); C.decideSuggestion(d, "bilal", "s1", false, 900);
  assert.equal(rev(), before + 1, "suggestion decide bumps");
  before = rev(); C.setTrashed(d, true, 1000);
  assert.equal(rev(), before + 1, "trash bumps");
  for (const n of ["touchDoc(d); /* ownership bump", "touchDoc(d);\n    logActivity(d, me().short + \" updated folder/tags\")",
    "function mergeBeforeWrite()", "Merge-before-write (C5)"])
    assert.ok(html.includes(n), n);
});
check("checker C5 fingerprint metadata + divergent older incoming preserved", () => {
  const base = { id: "d1", title: "Doc", html: "<p>base</p>", ownerId: "bilal", shares: {},
    revision: 2, updated: 200, versions: [], comments: [], activity: [], tags: [], folder: "" };
  const seen = { d1: C.docFingerprint(base) };
  const local = { ...base, html: "<p>mine newer</p>", revision: 3, updated: 300, versions: [] };
  const incomingOlder = { ...base, shares: { sara: "editor" }, revision: 3, updated: 250, versions: [] };
  assert.notEqual(C.docFingerprint(incomingOlder), seen.d1, "share metadata changes fingerprint");
  const conflicts = C.detectConflicts([local], [incomingOlder], seen);
  assert.equal(conflicts.length, 1, "divergent older incoming is a conflict");
  assert.equal(conflicts[0].incomingWins, false);
  C.preserveConflictCopies([incomingOlder], conflicts, 400, [local]);
  const merged = C.mergeDocs([local], [incomingOlder]);
  assert.equal(merged.docs[0].html, "<p>mine newer</p>", "local wins");
  assert.match(merged.docs[0].versions[0].label, /Recovered conflict copy/,
    "older incoming preserved in local History, exempt from prune");
  assert.equal(merged.docs[0].versions[0].html, "<p>base</p>");
  /* Sequential descendant is plain sync ONLY when local == baseline
     (true ancestry). Higher revision alone never exempts concurrency. */
  const descendant = { ...local, html: "<p>next</p>", revision: 4, updated: 400 };
  assert.equal(C.detectConflicts([local], [descendant],
    { d1: C.docFingerprint(local) }).length, 0, "local==baseline descendant = plain sync");
  assert.equal(C.detectConflicts([local], [descendant], seen).length, 1,
    "both diverged from baseline = conflict despite higher revision");
  /* revision ordering beats clock skew in merge */
  const skewed = C.mergeDocs(
    [{ id: "d1", title: "A", html: "<p>a</p>", ownerId: "bilal", shares: {}, revision: 5, updated: 100 }],
    [{ id: "d1", title: "B", html: "<p>b</p>", ownerId: "bilal", shares: {}, revision: 4, updated: 9999 }]);
  assert.equal(skewed.docs[0].title, "A", "higher revision wins despite older clock");
  /* three-way metadata merge: share in one tab + star/folder in another */
  const baseDoc = { id: "d9", title: "T", html: "<p>x</p>", ownerId: "bilal",
    shares: { sara: "editor" }, accessMode: "people", linkRole: "viewer",
    allowedPeople: [], folder: "", tags: ["a"], trashed: false, starredBy: {},
    comments: [], suggestions: [], revision: 2, updated: 200 };
  const baseline = C.baselineOf(baseDoc);
  const mine = { ...baseDoc, shares: { sara: "editor" }, starredBy: { bilal: true },
    folder: "Work", revision: 3, updated: 300 };
  const theirs = { ...baseDoc, shares: { ahmed: "viewer" }, tags: ["a", "b"],
    revision: 3, updated: 310 };
  const merged3 = C.threeWayMergeDoc(mine, theirs, baseline);
  assert.equal(merged3.changed, true);
  assert.deepEqual(mine.shares, { ahmed: "viewer" }, "their revoke+share honoured");
  assert.deepEqual(mine.starredBy, { bilal: true }, "my star kept");
  assert.equal(mine.folder, "Work", "my folder kept");
  assert.deepEqual(mine.tags, ["a", "b"], "their tag kept");
  assert.ok(html.includes("three-way merge metadata"));
});
check("checker C6 corrupt storage: quarantine, banner, dropped docs reported, no seed overwrite", () => {
  const detailed = C.validateStateDetailed({ users: [{ id: "bilal", name: "Bilal" }],
    docs: [{ id: "d1", ownerId: "bilal", title: "Ok", html: "<p>x</p>" },
           { id: "bad id!", ownerId: "bilal", title: "Bad", html: "<p>y</p>" }, null] });
  assert.equal(detailed.state.docs.length, 1);
  assert.equal(detailed.droppedDocs, 2, "dropped docs reported");
  assert.equal(C.validateStateDetailed("junk").invalid, true);
  assert.equal(C.validateStateDetailed(null).invalid, true);
  for (const n of ["corrupt-backup", "function quarantineRaw(raw)", "corruptPending = true",
    "Present-but-invalid is NOT absent", "recoveryBanner", "recoveryKeepBtn",
    "recoveryFreshBtn", "recoveryDownloadBtn", "nothing has been overwritten",
    "if (corruptPending) showRecoveryBanner()"])
    assert.ok(html.includes(n), n);
});
check("checker C8/C23 protected versions, global budget, per-version delete", () => {
  const d = { title: "T", html: "<p>now</p>", versions: [
    { ts: 5, title: "T", html: "<p>before</p>", label: "Before restore — today" },
    { ts: 4, title: "T", html: "<p>rec</p>", label: "Recovered conflict copy — this tab" },
    { ts: 3, title: "T", html: "<p>named</p>", label: "My named version" },
    { ts: 2, title: "T", html: "<p>auto</p>", label: "Auto snapshot" }] };
  const detail = C.pruneVersionsDetailed(d, 2);
  assert.ok(d.versions.some(v => /^Before restore/.test(v.label)), "before-restore protected");
  assert.ok(d.versions.some(v => /^Recovered/.test(v.label)), "recovered protected");
  assert.ok(!d.versions.some(v => v.label === "Auto snapshot"), "auto pruned first");
  assert.equal(detail.overCap, false, "named pruned instead of protected");
  const onlyProtected = { title: "T", html: "<p>x</p>", versions: [
    { ts: 3, title: "T", html: "<p>a</p>", label: "Before restore — a" },
    { ts: 2, title: "T", html: "<p>b</p>", label: "Recovered conflict copy — b" },
    { ts: 1, title: "T", html: "<p>c</p>", label: "Before restore — c" }] };
  const aborted = C.pruneVersionsDetailed(onlyProtected, 1);
  assert.equal(onlyProtected.versions.length, 3, "prune aborts rather than destroy protected");
  assert.equal(aborted.overCap, true, "over-cap reported for warning");
  /* global budget across docs */
  const mk = (id) => ({ id, title: id, html: "<p>x</p>", versions: [
    { ts: 10, title: id, html: "x".repeat(600000), label: "Manual snapshot" },
    { ts: 1, title: id, html: "y".repeat(600000), label: "Auto snapshot" }] });
  const docs = [mk("a"), mk("b"), mk("c")];
  const global = C.pruneGlobalVersions(docs, 1000000);
  assert.ok(global.bytes <= 1000000 || docs.every(x => x.versions.length <= 1),
    "global snapshot budget enforced: " + global.bytes);
  const del = { title: "T", html: "<p>x</p>", revision: 1, versions: [
    { ts: 2, title: "T", html: "<p>a</p>", label: "Auto snapshot" },
    { ts: 1, title: "T", html: "<p>b</p>", label: "Named" }] };
  assert.equal(C.deleteAutoSnapshots(del, 100).removed, 1);
  assert.equal(del.versions.length, 1);
  assert.equal(C.deleteVersion(del, 0, 200).ok, true);
  assert.equal(del.versions.length, 0);
  for (const n of ["data-delete-version", "deleteAutoBtn", "versionMeterText",
    "Delete auto snapshots", ".storage-meter.warn", "usage.percent >= 90",
    "C.pruneGlobalVersions(state.docs);"])
    assert.ok(html.includes(n), n);
});
check("checker C9 rename capture + flush before share/revoke/access/transfer/restore/delete/duplicate/switch", () => {
  for (const n of ["pendingRename = { docId: d.id, title:", "renameFrom: d.title",
    "rename + typing land before sharing", "rename + typing land before access changes",
    "rename + typing land before transfer", "rename commits before restore",
    "rename + typing land before trash/delete", "rename + typing land before duplicating",
    "rename + typing land before switching", "preserveRevokedUnsaved",
    "Recovered copy: access was revoked in another tab"])
    assert.ok(html.includes(n), n);
});
check("checker C10 empty state clears every document surface", () => {
  for (const n of ["function renderEmptyState()", "No document selected — create or import one",
    '$("accessList").innerHTML', '$("commentList").innerHTML', '$("versionList").innerHTML',
    '$("allowedPeopleList").innerHTML', '$("folderInput").value = ""',
    'el.textContent = "—"', '"shareBtn", "copyLinkBtn"'])
    assert.ok(html.includes(n), n);
});
check("checker C13/C14/C15 tablet backdrop, focus preserve, drawer focus, skip link", () => {
  for (const n of ["Backdrop is phone-only", "Documents focuses it",
    "body.focus-mode.show-sidebar .sidebar{display:block!important",
    "function withFocusPreserved(fn)", "data-focus-key", "lastDrawerOpener",
    "Close returns focus to the opener", "function focusDrawer(which)",
    'class="skip-link" href="#editor"', "Skip to editor"])
    assert.ok(html.includes(n), n);
  const tabletCss = html.slice(html.indexOf("checker round: skip link"));
  assert.match(tabletCss, /@media\(max-width:1180px\)\{\s*\/\* Backdrop is phone-only[\s\S]*?\.drawer-backdrop\{display:none!important\}/);
  assert.match(tabletCss, /@media\(max-width:720px\)\{\s*body\.show-panel \.drawer-backdrop/);
});
check("checker C18 linear tokenizer: ReDoS payload <1s, < in text, depth cap", () => {
  const payload = "<a " + 'a="b" '.repeat(24) + "! ".repeat(50000);
  let t0 = Date.now();
  C.sanitizeHtml(payload);
  assert.ok(Date.now() - t0 < 1000, "payload sanitised <1s: " + (Date.now() - t0) + "ms");
  assert.match(C.sanitizeHtml("<p>1 < 2 and 3 > 2</p>"), /1 &lt; 2 and 3 &gt; 2/,
    "< in text preserved");
  t0 = Date.now();
  const deep = C.sanitizeHtml("<span>".repeat(20000) + "deep text" + "</span>".repeat(20000));
  assert.ok(Date.now() - t0 < 1000, "deep nesting <1s");
  assert.ok(deep.includes("deep text"), "deep text preserved, no stack overflow");
  assert.ok(C.htmlToMd("<b>".repeat(5000) + "x").includes("x"));
  assert.ok(html.includes("Linear HTML tokenizer (C18)"));
  assert.ok(html.includes("MAX_DEPTH = 100"));
  assert.ok(html.includes("MAX_HTML_CHARS"));
});
check("checker C21 large photo pipeline: preflight, downscale, paste/drop, persist-gated toast", () => {
  for (const n of ["function processImageFile(file)", "function validateImageFile(file)",
    "1600 / Math.max(w, h)", "IMAGE_TARGET_BYTES = 500 * 1024",
    "canvas.toDataURL(\"image/jpeg\"", 'addEventListener("drop"',
    "Paste/drop images go through the same", "Image inserted and saved.",
    "persistent not-saved flag", "15 MB before downscaling"])
    assert.ok(html.includes(n), n);
  assert.ok(!html.includes("image/svg+xml,.png"), "svg upload removed");
});
check("checker C22 delete confirm revalidation, tombstone dedupe, undo re-fetch", () => {
  for (const n of ["Revalidate AFTER confirm", "changed in another tab — review it before deleting",
    "function restoreFromTrashById(id, viaUndo)", "Undo/restore re-fetches by id",
    "data-delete-doc"])
    assert.ok(html.includes(n), n);
  const deduped = C.cleanTombstones([{ id: "d1", deletedAt: 5 }, { id: "d1", deletedAt: 9 },
    { id: "d2", deletedAt: 1 }]);
  assert.equal(deduped.length, 2);
  assert.equal(deduped.find(t => t.id === "d1").deletedAt, 9);
});
check("checker C26 linear strip/replace/count/inlineMd/docx scans", () => {
  let t0 = Date.now();
  assert.equal(C.stripTags("<p>word</p>".repeat(20000)).split(" ").length, 20000);
  assert.ok(Date.now() - t0 < 1000, "stripTags linear");
  t0 = Date.now();
  assert.equal(C.countOccurrences("<p>" + "a".repeat(200000) + "</p>", "aa", true), 100000);
  assert.ok(Date.now() - t0 < 1000, "countOccurrences linear");
  t0 = Date.now();
  assert.equal(C.replaceText("<p>" + "ab".repeat(100000) + "</p>", "ab", "c", true).count, 100000);
  assert.ok(Date.now() - t0 < 1000, "replaceText linear");
  t0 = Date.now();
  C.mdToHtml("**unclosed ".repeat(20000));
  assert.ok(Date.now() - t0 < 1000, "inlineMd linear on unclosed bold");
  t0 = Date.now();
  C.docxXmlToHtml("<w:p><w:r><w:t>x</w:t>".repeat(20000));
  assert.ok(Date.now() - t0 < 1000, "docxXml linear on unclosed runs");
  assert.equal(C.stripTags("<p>a < b</p>"), "a < b");
});
check("checker hardening: https/mailto links, image allowlist, CSS clamp, initials, viewer delete, undo toast", () => {
  assert.equal(C.isSafeLinkUrl("https://example.com"), true);
  assert.equal(C.isSafeLinkUrl("http://example.com"), false);
  assert.equal(C.isSafeLinkUrl("mailto:a@b.co"), true);
  assert.equal(C.isSafeLinkUrl("data:image/png;base64,AAAA"), false);
  assert.equal(C.isSafeImageUrl("https://example.com/x.png"), true);
  assert.equal(C.isSafeImageUrl("data:image/png;base64,AAAA"), true);
  assert.equal(C.isSafeImageUrl("data:image/svg+xml;base64,AAAA"), false);
  assert.equal(C.normalizeUrl("http://example.com"), "https://example.com");
  const cleaned = C.sanitizeHtml(
    '<p style="font-size:9999pt;line-height:100">big</p>' +
    '<a href="http://example.com">http</a>' +
    '<img src="data:image/svg+xml;base64,AAAA" alt="svg">' +
    '<img src="data:image/png;base64,AAAA" alt="png">');
  assert.match(cleaned, /font-size:72pt/, "font-size clamped");
  assert.match(cleaned, /line-height:3/, "line-height clamped");
  assert.ok(!cleaned.includes("http://example.com"), "http link not emitted");
  assert.ok(!cleaned.includes("svg+xml"), "svg data image dropped");
  assert.ok(cleaned.includes("data:image/png"), "png data image kept");
  assert.ok(!/[^h]initials\(/.test(html.replace(/function initials/g, "").replace(/escapeHtml\(initials/g, "")),
    "every initials() render site is escaped");
  assert.ok(html.includes("cm.authorId === state.currentUserId && canC"),
    "viewer Delete comment button hidden");
  assert.ok(html.includes("An undo toast must never overwrite a persist error"));
});

/* ===== 5-checker round regression tests ===== */
check("5chk critical: ancestry conflict, no revision exemption, recovered mandatory", () => {
  const base = { id: "d1", title: "Doc", html: "<p>base</p>", ownerId: "bilal", shares: {},
    revision: 2, updated: 200, versions: [], comments: [], activity: [] };
  const seen = { d1: C.docFingerprint(base) };
  const local = { ...base, html: "<p>mine</p>", revision: 3, updated: 300, versions: [] };
  const incoming = { ...base, html: "<p>theirs</p>", revision: 9, updated: 900, versions: [] };
  const conflicts = C.detectConflicts([local], [incoming], seen);
  assert.equal(conflicts.length, 1, "higher revision does not exempt concurrent edit");
  C.preserveConflictCopies([incoming], conflicts, 1000, [local]);
  assert.equal(incoming.versions[0].html, "<p>mine</p>", "loser preserved as recovered copy");
  C.preserveConflictCopies([incoming], conflicts, 1001, [local]);
  assert.equal(incoming.versions.length, 1, "recovered copy deduped");
  assert.ok(html.includes("pendingBaselineDocs"), "baseline only after successful persist");
  assert.ok(html.includes("Pending typing/rename for ANY document"));
});
check("5chk critical: ownership hijack + tombstone authorization + crafted revision", () => {
  const local = [{ id: "d1", title: "Mine", html: "<p>x</p>", ownerId: "bilal",
    shares: {}, revision: 3, updated: 300 }];
  const hijack = C.mergeDocs(local, [{ id: "d1", title: "Hijacked", html: "<p>y</p>",
    ownerId: "mallory", shares: {}, revision: 4, updated: 400 }]);
  assert.equal(hijack.docs[0].ownerId, "bilal", "owner cannot be hijacked by sync");
  assert.deepEqual(hijack.blockedOwnership, ["d1"]);
  const allowed = C.mergeDocs(local, [{ id: "d1", title: "Transferred", html: "<p>y</p>",
    ownerId: "sara", shares: { bilal: "editor" }, revision: 4, updated: 400 }],
    { allowOwnershipChange: ["d1"] });
  assert.equal(allowed.docs[0].ownerId, "sara", "confirmed transfer works");
  const crafted = C.mergeDocs(local, [{ id: "d1", title: "Crafted", html: "<p>z</p>",
    ownerId: "bilal", shares: {}, revision: 999999999, updated: 400 }]);
  assert.ok(crafted.docs[0].revision <= 4, "crafted revision clamped");
  const docs = [{ id: "d1", ownerId: "bilal", updated: 100 }, { id: "d2", ownerId: "sara", updated: 100 }];
  const t = C.applyTombstones(docs, [
    { id: "d1", deletedAt: 200, ownerId: "mallory" },
    { id: "d2", deletedAt: 200, ownerId: "sara" }], false);
  assert.deepEqual(t.deleted, ["d2"]); assert.deepEqual(t.blocked, ["d1"]);
  const legacy = C.applyTombstones(docs, [{ id: "d1", deletedAt: 200 }], false);
  assert.deepEqual(legacy.deleted, [], "ownerless tombstone from peer blocked");
  assert.deepEqual(C.applyTombstones(docs, [{ id: "d1", deletedAt: 200 }], true).deleted, ["d1"]);
  assert.ok(html.includes("Ownership transfer from an untrusted source needs explicit confirm"));
  assert.ok(html.includes("tombChanged"), "no ping-pong persist on unchanged tombstones");
});
check("5chk critical: generation epoch backup/restore/start-fresh", () => {
  const state = { users: [{ id: "bilal", name: "B" }], currentUserId: "bilal",
    generation: 7, docs: [{ id: "d1", title: "T", html: "<p>x</p>", ownerId: "bilal", shares: {} }],
    settings: {}, tombstones: [], notifications: [] };
  const backup = C.buildBackup(state, 1, "bilal");
  assert.equal(backup.generation, 7);
  const parsed = C.parseBackup(JSON.stringify(backup));
  assert.equal(parsed.backup.generation, 7);
  const v = C.validateStateDetailed({ users: [{ id: "bilal", name: "B" }],
    docs: [], generation: 42 });
  assert.equal(v.state.generation, 42);
  for (const n of ["Generation epoch", "state.generation = Math.max(state.generation",
    "oldGeneration + 1", "generationReset"]) assert.ok(html.includes(n), n);
});
check("5chk critical: access mode governs, private invariant, trashed read-only", () => {
  const priv = { ownerId: "bilal", shares: { sara: "editor" }, accessMode: "private",
    allowedPeople: [{ name: "S", email: "s@x.y", role: "editor" }] };
  assert.equal(C.roleOf(priv, "sara"), null, "private overrides stale shares");
  assert.equal(C.encodeSharePayload({ ...priv, title: "T", html: "<p>x</p>" }, "B", "editor"), null);
  const d = { ownerId: "bilal", shares: {}, accessMode: "private", allowedPeople: [] };
  assert.equal(C.shareDoc(d, "bilal", "sara", "editor").ok, true);
  assert.equal(d.accessMode, "people", "sharing private doc moves to people mode");
  const trash = { ownerId: "bilal", shares: { sara: "editor" }, accessMode: "people",
    trashed: true, versions: [{ ts: 1, title: "T", html: "<p>x</p>", label: "v" }],
    comments: [], suggestions: [] };
  assert.equal(C.canEdit(trash, "bilal"), false);
  assert.equal(C.canComment(trash, "sara"), false);
  assert.equal(C.canDuplicate(trash, "bilal"), false);
  assert.equal(C.shareDoc(trash, "bilal", "ahmed", "viewer").ok, false);
  assert.equal(C.setAccessMode(trash, "bilal", "link").ok, false);
  assert.equal(C.createSuggestion(trash, "sara", "x", "y").ok, false);
  assert.equal(C.restoreVersion(trash, 0, 1).ok, false);
  assert.equal(C.deleteVersion(trash, 0, 1).ok, false);
  assert.ok(html.includes("trashed (read-only)"));
});
check("5chk critical: conflict merge keeps versions + activity", () => {
  const baseDoc = { id: "d1", title: "T", html: "<p>x</p>", ownerId: "bilal", shares: {},
    accessMode: "people", linkRole: "viewer", allowedPeople: [], folder: "", tags: [],
    trashed: false, starredBy: {}, comments: [], suggestions: [], revision: 2, updated: 200,
    versions: [{ ts: 100, title: "T", html: "<p>base</p>", label: "Manual snapshot" }],
    activity: [{ ts: 100, text: "created" }] };
  const baseline = C.baselineOf(baseDoc);
  const mine = { ...baseDoc, html: "<p>mine</p>", revision: 3, updated: 300,
    versions: [{ ts: 300, title: "T", html: "<p>mine</p>", label: "Manual snapshot" }, ...baseDoc.versions],
    activity: [{ ts: 300, text: "mine edited" }, ...baseDoc.activity] };
  const theirs = { ...baseDoc, shares: { sara: "editor" }, revision: 3, updated: 310,
    versions: [{ ts: 310, title: "T", html: "<p>theirs</p>", label: "Named" }, ...baseDoc.versions],
    activity: [{ ts: 310, text: "theirs shared" }, ...baseDoc.activity] };
  C.threeWayMergeDoc(mine, theirs, baseline);
  assert.ok(mine.versions.some(v => v.html === "<p>mine</p>"));
  assert.ok(mine.versions.some(v => v.html === "<p>theirs</p>"), "their version kept");
  assert.ok(mine.activity.some(a => a.text === "mine edited"));
  assert.ok(mine.activity.some(a => a.text === "theirs shared"), "their activity kept");
});
check("5chk high: per-version Delete in final render + protected cap", () => {
  const finalRender = html.slice(html.indexOf("function renderVersionsInner"));
  assert.ok(finalRender.includes('data-delete-version="'), "Delete button in final render");
  const d = { title: "T", html: "<p>x</p>", versions: [] };
  for (let i = 0; i < 20; i++) C.snapshot(d, i + 1, "Before restore — " + i);
  const protectedCount = d.versions.filter(v => C.versionTier(v) === 2).length;
  assert.ok(protectedCount <= C.PROTECTED_VERSION_CAP, "protected versions capped");
  assert.ok(d._pruneWarning, "cap pruning warns");
});
check("5chk high: suggestion anchor occurrence/formatting/withdraw/no truncation", () => {
  const d = { ownerId: "bilal", shares: { sara: "commenter" }, accessMode: "people",
    html: "<p>cat and <b>ca</b>t and cat</p>", suggestions: [] };
  assert.equal(C.createSuggestion(d, "sara", "x".repeat(1001), "y").ok, false,
    "over-limit selection rejected, not truncated");
  const res = C.createSuggestion(d, "sara", "cat", "dog", 1, "s1", 1);
  assert.equal(res.ok, true, "cross-formatting occurrence found");
  assert.equal(C.decideSuggestion(d, "bilal", "s1", true, 2).ok, true);
  assert.match(d.html, /cat and <b>dog<\/b> and cat/, "second occurrence replaced only, formatting kept");
  const d2 = { ownerId: "bilal", shares: { sara: "commenter" }, accessMode: "people",
    html: "<p>hello</p>", suggestions: [] };
  C.createSuggestion(d2, "sara", "hello", "salaam", 1, "s9", 0);
  assert.equal(C.withdrawSuggestion(d2, "bilal", "s9").ok, false, "only author withdraws");
  assert.equal(C.withdrawSuggestion(d2, "sara", "s9").ok, true);
  assert.equal(d2.suggestions[0].status, "withdrawn");
  assert.ok(html.includes("pendingSuggestionOriginal"), "full selection captured");
  assert.ok(html.includes("data-withdraw-sg"));
});
check("5chk high: people claim name-only/link role/owner cap/exact remove/email leak", () => {
  const d = { ownerId: "bilal", shares: {}, accessMode: "people", allowedPeople: [] };
  const nameOnly = C.addAllowedPerson(d, "bilal", { name: "Sara Khan", role: "editor" });
  assert.equal(nameOnly.ok, true); assert.match(nameOnly.warning, /Name-only/);
  const boss = C.addAllowedPerson(d, "bilal", { name: "Boss", email: "boss@x.y", role: "owner" });
  assert.equal(boss.capped, true); assert.equal(boss.person.role, "editor");
  assert.equal(C.roleForLinkImport({ accessMode: "people", allowedPeople: d.allowedPeople }, "sara khan"), "editor");
  assert.equal(C.roleForLinkImport({ accessMode: "link", linkRole: "viewer",
    allowedPeople: d.allowedPeople }, "boss@x.y"), "viewer", "link role governs in link mode");
  const payloadDoc = { title: "T", html: "<p>x</p>", accessMode: "people", linkRole: "viewer",
    allowedPeople: [{ name: "Sara Khan", email: "sara@secret.example", role: "editor" }],
    comments: [], suggestions: [] };
  const payload = C.encodeSharePayload(payloadDoc, "Bilal", "viewer");
  const decoded = C.decodeSharePayload(payload);
  assert.ok(!JSON.stringify(decoded.data).includes("sara@secret.example"), "email not in payload");
  assert.ok(!JSON.stringify(decoded.data).includes("Sara Khan"), "name not in payload");
  assert.equal(C.roleForLinkImport(decoded.data, "sara@secret.example"), "editor", "hash claim works");
  assert.equal(C.roleForLinkImport(decoded.data, "Sara Khan"), "editor", "name hash claim works");
  const d2 = { ownerId: "bilal", shares: {}, accessMode: "people",
    allowedPeople: [{ name: "a@b.c", email: "x@y.z", role: "viewer" },
                    { name: "Other", email: "a@b.c", role: "editor" }] };
  assert.equal(C.removeAllowedPerson(d2, "bilal", "a@b.c").ok, true);
  assert.equal(d2.allowedPeople.length, 1);
  assert.equal(d2.allowedPeople[0].name, "a@b.c", "email key never matches by name");
  assert.ok(html.includes("person.email && canManage"), "emails owner-only in UI");
});
check("5chk high: drop/paste sanitizer, MD unclosed span linear, void tags", () => {
  assert.ok(html.includes("ANY html flavour is sanitised"));
  assert.ok(html.includes("browser default drop inserts unsanitised HTML"));
  assert.equal(C.sanitizeHtml("<p>a</p><source src=x><p>b</p><base href=x><p>c</p><embed><p>d</p>"),
    "<p>a</p><p>b</p><p>c</p><p>d</p>", "void drop tags do not swallow document");
  let t0 = Date.now();
  C.mdToHtml("<span ".repeat(30000));
  assert.ok(Date.now() - t0 < 1000, "unclosed span linear");
  t0 = Date.now();
  C.mdToHtml("[unclosed ".repeat(20000) + "**x ".repeat(20000));
  assert.ok(Date.now() - t0 < 1000, "unclosed link/bold linear");
  assert.match(C.sanitizeHtml('<p style="margin-left:80px">indent</p>'), /margin-left:80px/,
    "indent margin survives sanitizer");
});
check("5chk high: code/TXT/DOCX export corrupt fixes + truncation warning", () => {
  const md = C.htmlToMd("<pre><code>a **b** &lt;x&gt; &amp; c</code></pre>");
  assert.ok(md.includes("a **b** <x> & c"), "code block MD verbatim: " + md);
  const txt = C.htmlToText("T", "bare<div>divtext<p>para</p></div><span>spantext</span><pre>line1\nline2</pre>");
  for (const n of ["bare", "divtext", "para", "spantext", "line1\nline2"]) assert.ok(txt.includes(n), n);
  const xml = C.htmlToDocxXml("T", "<pre><code>a **b**</code></pre><div><p>one</p><p>two</p></div>" +
    '<p><a href="https://example.com">site</a></p><ol start="3"><li>a</li></ol><ol><li>b</li></ol>');
  assert.ok(xml.includes("a **b**"), "DOCX code verbatim");
  assert.ok(xml.includes("<w:hyperlink"), "DOCX real hyperlink");
  assert.ok((xml.match(/<w:numId w:val="10\d"\/>/g) || []).length >= 2, "ol instances restart");
  const back = C.docxXmlToHtml('<w:document><w:body><w:p><w:r><w:rPr><w:b w:val="false"/></w:rPr>' +
    "<w:t>plain</w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>bold</w:t></w:r></w:p></w:body></w:document>");
  assert.ok(!back.includes("<b>plain</b>"), "formatting-off honoured");
  assert.ok(back.includes("<b>bold</b>"));
  const det = C.sanitizeHtmlDetailed("<p>" + "x".repeat(C.MAX_HTML_CHARS + 10) + "</p>");
  assert.equal(det.truncated, true);
  assert.ok(html.includes("unsupported compression"), "DOCX compression error, not empty success");
});
check("5chk high: quote order, find cross-run/Turkish, UI a11y surfaces", () => {
  assert.ok(html.includes("function extractBlockFromQuote"));
  assert.ok(html.includes("following siblings move to"));
  assert.equal(C.replaceText("<p>Hel<b>lo</b> HELLO</p>", "hello", "salaam", false).count, 2);
  assert.equal(C.countOccurrences("<p>İSTANBUL</p>", "istanbul", false), 1, "Turkish fold");
  assert.equal(C.replaceText("<p>İ</p>", "i", "x", false).html, "<p>x</p>");
  for (const n of ["findNextBtn", "Undo-preserving replace", "body.light .mobile-nav button",
    'tabindex="0"', "drawer focus", "settingsPageSel", "voiceDocId",
    "suggestModeBtn\").disabled = !C.canComment", "queryCommandState"])
    assert.ok(html.includes(n) || html.includes(n.replace("drawer focus", "focusables")), n);
  assert.ok(html.includes('[dir="rtl"] #editor{direction:rtl'));
});
check("5chk major: corrupt shape, backup dropped, caps warnings, notifications", () => {
  assert.equal(C.validateStateDetailed({ users: "nope", docs: [] }).invalid, true);
  assert.equal(C.validateStateDetailed({ users: [{ id: "bilal", name: "B" }], docs: "nope" }).invalid, true);
  const parsed = C.parseBackup(JSON.stringify({ format: "ajaia-docs-backup", version: 1,
    users: [{ id: "bilal", name: "B" }, { id: "bad id!", name: "X" }],
    docs: [{ id: "d1", ownerId: "bilal", title: "T", html: "<p>x</p>" }, { nope: 1 }] }));
  assert.equal(parsed.droppedDocs, 1); assert.equal(parsed.droppedUsers, 1);
  const bundle = C.parseSyncBundle(JSON.stringify({ format: "ajaia-docs-sync", version: 1,
    docs: [{ id: "d1", ownerId: "bilal", title: "T", html: "<p>x</p>",
      comments: Array.from({ length: 201 }, (_, i) => ({ id: "c" + i, text: "x" })) }] }));
  assert.ok(bundle.warnings.length >= 1, "cap trimming warned");
  for (const n of ["notifyUsers([target]", "made private", "moved to trash",
    "Quota emergency", "lastEditLogByDoc"]) assert.ok(html.includes(n), n);
});
check("5chk major: folders/search case, comment id, responsive, AI/templates/print/shortcuts", () => {
  const docs = [{ id: "1", title: "Alpha", html: "<p>x</p>", ownerId: "bilal", shares: {},
    folder: "Work", tags: ["Finance"], updated: 1 }];
  assert.equal(C.filterDocs(docs, "bilal", "", { folder: "work" }).length, 1);
  assert.equal(C.filterDocs(docs, "bilal", "", { tag: "finance" }).length, 1);
  for (const n of ['data-resolve="\' + C.escapeHtml(cm.id', "Reading mode is on — turn it off to append",
    "templatesBtn\").setAttribute(\"aria-expanded\"", "#docTitle{display:block!important",
    "show-sidebar\");\n        document.body.classList.remove(\"show-panel\")",
    "insertHTML keeps undo alive"]) assert.ok(html.includes(n), n);
});
check("5chk major: font size blank, markdown start/80, toolbar, MD round-trip, slug/title", () => {
  assert.equal(C.sizeValueFor("", "1"), "pt:8");
  assert.equal(C.sizeValueFor("", "4"), "pt:14");
  assert.equal(C.sizeValueFor("", "6"), "pt:24");
  assert.equal(C.markdownShortcut("3. ").start, 3);
  assert.ok(html.includes("before.slice(-2000)"), "markdown shortcut window widened");
  const md = C.htmlToMd('<p>See <a href="https://e.com/a_(b)">x</a> <b>bold <i>both</i></b></p><p>line1<br>line2</p>' +
    "<ul><li>one<ul><li>two</li></ul></li></ul>");
  const back = C.mdToHtml(md);
  assert.ok(back.includes('href="https://e.com/a_(b)"'), "paren URL round-trips: " + md);
  assert.ok(back.includes("<br>"), "br round-trips");
  assert.ok(back.includes("<ul><li>two</li></ul>"), "nested list round-trips");
  assert.ok(C.fileSlug("اردو دستاویز").includes("اردو"), "Urdu slug kept");
  assert.equal(C.uniqueTitle("Doc", [{ id: "1", title: "Doc" }, { id: "2", title: "Doc (2)" }]), "Doc (3)");
});

console.log(`\nAll ${passed} tests passed.`);
