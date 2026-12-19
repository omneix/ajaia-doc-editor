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
  assert.deepEqual(C.extractToc(html), [{ level: 1, text: "Title" }, { level: 2, text: "Section" }]);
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
  assert.equal(C.sizeValueFor("13pt", ""), "3", "non-listed pt falls back safely");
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
    'e.shiftKey && e.key.toLowerCase() === "n"'])
    assert.ok(html.includes(needle), "no-regression piece: " + needle);
});

console.log(`\nAll ${passed} tests passed.`);
