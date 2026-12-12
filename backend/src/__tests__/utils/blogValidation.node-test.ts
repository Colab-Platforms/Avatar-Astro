// Run with: npm run test:blog-validation   (pure logic, no network, no database)
import { test } from "node:test";
import assert from "node:assert/strict";
import { blogSlugify, htmlToText, parseBlogInput, parseCategoryInput, readTimeMinutes, sanitizeBlogHtml } from "../../modules/blog/blog.validation.js";

test("sanitiser removes scripts, handlers, iframes and unsafe links but keeps normal formatting", () => {
  const dirty =
    '<h2>Title</h2><p onclick="x()">Hello <strong>world</strong><script>alert(1)</script></p>' +
    '<a href="javascript:alert(1)">bad</a><a href="https://example.com">ok</a><iframe src="https://evil.test"></iframe>' +
    '<img src="data:image/png;base64,AAAA" onerror="x()"><img src="https://img.test/a.png" alt="a"><style>p{}</style>';
  const clean = sanitizeBlogHtml(dirty);
  assert.ok(!/script|onclick|onerror|iframe|javascript:|data:|<style/i.test(clean), clean);
  assert.match(clean, /<h2>Title<\/h2>/);
  assert.match(clean, /<strong>world<\/strong>/);
  assert.match(clean, /<a href="https:\/\/example.com" target="_blank" rel="noopener noreferrer">ok<\/a>/);
  assert.match(clean, /<img src="https:\/\/img.test\/a.png" alt="a"/);
});

test("slugs are lowercase, hyphenated and never empty", () => {
  assert.equal(blogSlugify("How to Read Your Birth Chart: Planets, Signs & Houses!"), "how-to-read-your-birth-chart-planets-signs-houses");
  assert.equal(blogSlugify("  Moon’s   Secret  "), "moons-secret");
  assert.equal(blogSlugify("!!!"), "post");
  assert.ok(blogSlugify("a".repeat(300)).length <= 100);
});

test("reading time rounds up from about 200 words a minute and is at least one minute", () => {
  assert.equal(readTimeMinutes("<p>short</p>"), 1);
  assert.equal(readTimeMinutes(`<p>${"word ".repeat(450)}</p>`), 3);
  assert.equal(htmlToText("<p>Hello&nbsp;<b>there</b></p>"), "Hello there");
});

test("create needs a real title; unknown fields are ignored; content is sanitised on the way in", () => {
  assert.throws(() => parseBlogInput({ title: "ab" }, "create"), /Title/);
  const out = parseBlogInput({ title: "A good title", content: "<p>Hi</p><script>x</script>", hacked: true, authorId: "someone" }, "create");
  assert.equal(out.content, "<p>Hi</p>");
  assert.ok(!("hacked" in out) && !("authorId" in out));
});

test("slug, status, urls and tags are validated", () => {
  assert.throws(() => parseBlogInput({ title: "Valid title", slug: "Not A Slug" }, "create"), /Slug/);
  assert.throws(() => parseBlogInput({ title: "Valid title", status: "LIVE" }, "create"), /status/);
  assert.throws(() => parseBlogInput({ title: "Valid title", coverImageUrl: "javascript:alert(1)" }, "create"), /coverImageUrl/);
  assert.throws(() => parseBlogInput({ title: "Valid title", canonicalUrl: "/relative" }, "create"), /canonicalUrl/);
  assert.throws(() => parseBlogInput({ title: "Valid title", publishedAt: "not a date" }, "create"), /publishedAt/);
  assert.throws(() => parseBlogInput({ title: "Valid title", tags: Array.from({ length: 11 }, (_, i) => `t${i}`) }, "create"), /10 tags/);
  const ok = parseBlogInput({ title: "Valid title", slug: "valid-title", tags: [" Moon ", "moon", "Sun Sign"], status: "PUBLISHED", canonicalUrl: "https://www.mybhagya.in/blog/valid-title" }, "create");
  assert.deepEqual(ok.tags, ["moon", "sun sign"]);
  assert.equal(ok.slug, "valid-title");
});

test("update only touches the fields that were sent", () => {
  assert.deepEqual(parseBlogInput({ status: "DRAFT" }, "update"), { status: "DRAFT" });
  assert.deepEqual(parseBlogInput({}, "update"), {});
});

test("category needs a name and gets a slug", () => {
  assert.throws(() => parseCategoryInput({ name: "x" }), /Category/);
  assert.deepEqual(parseCategoryInput({ name: "Vedic Astrology" }), { name: "Vedic Astrology", slug: "vedic-astrology" });
});
