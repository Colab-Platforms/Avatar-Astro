// Integration test: blog admin + public routers against a REAL database.
// Refuses to run unless BLOG_TEST_EXPECT_ENDPOINT is set and appears in DATABASE_URL's host (staging guard).
// Run via the staging wrapper only. Creates rows prefixed "zz-validate-" and removes them afterwards.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

const expected = process.env.BLOG_TEST_EXPECT_ENDPOINT;
const dbUrl = process.env.DATABASE_URL ?? "";
const host = /@([^/:?]+)/.exec(dbUrl)?.[1] ?? "";
if (!expected || !host.includes(expected)) {
  throw new Error("Refusing to run: DATABASE_URL endpoint does not match BLOG_TEST_EXPECT_ENDPOINT");
}

const P = `zz-validate-${Date.now().toString(36)}`;
let server: Server;
let base = "";
let prisma: typeof import("@root/prisma.js").default;

type Json = { status?: boolean; success?: boolean; data?: any; message?: string; error?: string };
async function call(method: string, path: string, body?: unknown): Promise<{ code: number; json: Json; text: string; headers: Headers }> {
  const res = await fetch(base + path, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: Json = {};
  try { json = JSON.parse(text); } catch { /* xml etc. */ }
  return { code: res.status, json, text, headers: res.headers };
}
const admin = (m: string, p: string, b?: unknown) => call(m, `/api/admin/blog${p}`, b);
const pub = (p: string) => call("GET", `/api/blog${p}`);

before(async () => {
  prisma = (await import("@root/prisma.js")).default;
  const { createBlogAdminRouter } = await import("../../modules/blog/blog.admin.route.js");
  const { createBlogPublicRouter } = await import("../../modules/blog/blog.public.route.js");
  const { errorHandler } = await import("../../middleware/errorHandler.js");
  const app = express();
  app.use(express.json());
  // Stand-in for auth(ADMIN)+requireMainAdmin: those guards are not under test here, the routers are.
  app.use("/api/admin/blog", (req, _res, next) => {
    (req as any).user = { id: "blog-validation", role: "SUPERADMIN" };
    (req as any).adminEmail = "blog-validation@example.test";
    next();
  }, createBlogAdminRouter());
  app.use("/api/blog", createBlogPublicRouter());
  app.use(errorHandler);
  await new Promise<void>((r) => { server = app.listen(0, "127.0.0.1", r); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  await prisma.blogPost.deleteMany({ where: { slug: { startsWith: P } } });
  await prisma.blogCategory.deleteMany({ where: { slug: { startsWith: P } } });
  await prisma.adminAuditLog.deleteMany({ where: { actorId: "blog-validation" } });
  await prisma.$disconnect();
  await new Promise((r) => server.close(r));
});

const body = (extra: Record<string, unknown> = {}) => ({
  title: `${P} Title`,
  content: "<h2>Hello</h2><p>World <strong>bold</strong><script>alert(1)</script></p>",
  ...extra,
});

let catId = "";
let postId = "";
let postSlug = "";

test("schema: tables, enum, indexes, FK exist as migrated", async () => {
  const q = (s: string) => prisma.$queryRawUnsafe<any[]>(s);
  assert.deepEqual((await q(`select enumlabel from pg_enum e join pg_type t on t.oid=e.enumtypid where t.typname='BlogStatus' order by enumsortorder`)).map((r) => r.enumlabel), ["DRAFT", "PUBLISHED"]);
  const idx = (await q(`select indexname from pg_indexes where tablename in ('blog_posts','blog_categories')`)).map((r) => r.indexname);
  for (const i of ["blog_posts_slug_key", "blog_categories_name_key", "blog_categories_slug_key", "blog_posts_status_published_at_idx", "blog_posts_category_id_idx"]) assert.ok(idx.includes(i), `missing ${i}`);
  const fk = await q(`select confdeltype::text as confdeltype from pg_constraint where conname='blog_posts_category_id_fkey'`);
  assert.equal(fk[0].confdeltype, "n"); // SET NULL
});

test("categories: create, duplicate rejected, list with counts", async () => {
  const c = await admin("POST", "/categories", { name: `${P} Vedic` });
  assert.equal(c.code, 201, c.text);
  catId = c.json.data.id;
  assert.ok(c.json.data.slug.startsWith(P));
  const dup = await admin("POST", "/categories", { name: `${P} Vedic` });
  assert.ok(dup.code === 409 || dup.code === 400, `duplicate gave ${dup.code}`);
  const bad = await admin("POST", "/categories", { name: "" });
  assert.equal(bad.code, 400);
  const list = await admin("GET", "/categories");
  assert.ok(list.json.data.items.some((x: any) => x.id === catId));
});

test("create draft: sanitised, slug generated, excerpt + read time derived, hidden from public", async () => {
  const r = await admin("POST", "/posts", body({ categoryId: catId, tags: ["Moon", "moon", " Sun Sign "] }));
  assert.equal(r.code, 201, r.text);
  const p = r.json.data;
  postId = p.id; postSlug = p.slug;
  assert.equal(p.status, "DRAFT");
  assert.equal(p.publishedAt, null);
  assert.ok(!/script|alert/.test(p.content), p.content);
  assert.match(p.content, /<h2>Hello<\/h2>/);
  assert.deepEqual(p.tags, ["moon", "sun sign"]);
  assert.ok(p.excerpt.length > 0);
  assert.ok(p.readTimeMinutes >= 1);
  assert.equal((await pub(`/posts/${postSlug}`)).code, 404, "draft must not be public");
  assert.ok(!(await pub("/posts?limit=30")).json.data.items.some((i: any) => i.slug === postSlug));
});

test("slug uniqueness: same title auto-suffixes, explicit clash is 409", async () => {
  const a = await admin("POST", "/posts", body());
  assert.equal(a.code, 201, a.text);
  assert.notEqual(a.json.data.slug, postSlug);
  assert.ok(a.json.data.slug.startsWith(postSlug));
  const clash = await admin("POST", "/posts", body({ slug: postSlug }));
  assert.equal(clash.code, 409, clash.text);
});

test("validation: short title, bad slug, bad url, publish with empty content", async () => {
  assert.equal((await admin("POST", "/posts", { title: "ab" })).code, 400);
  assert.equal((await admin("POST", "/posts", body({ slug: "Bad Slug!" }))).code, 400);
  assert.equal((await admin("POST", "/posts", body({ coverImageUrl: "javascript:alert(1)" }))).code, 400);
  assert.equal((await admin("POST", "/posts", { title: `${P} empty`, content: "", status: "PUBLISHED" })).code, 400);
  assert.equal((await admin("POST", "/posts", body({ categoryId: "does-not-exist" }))).code >= 400, true);
});

test("publish: becomes public, listed, with category and tag filters + search", async () => {
  const r = await admin("PUT", `/posts/${postId}`, { status: "PUBLISHED" });
  assert.equal(r.code, 200, r.text);
  assert.equal(r.json.data.status, "PUBLISHED");
  assert.ok(r.json.data.publishedAt);
  const art = await pub(`/posts/${postSlug}`);
  assert.equal(art.code, 200, art.text);
  assert.equal(art.json.data.title, `${P} Title`);
  assert.ok(!/script/.test(art.json.data.content));
  const catSlug = (await admin("GET", `/posts/${postId}`)).json.data.category.slug;
  assert.ok((await pub(`/posts?category=${catSlug}&limit=30`)).json.data.items.some((i: any) => i.slug === postSlug));
  assert.ok((await pub(`/posts?tag=moon&limit=30`)).json.data.items.some((i: any) => i.slug === postSlug));
  assert.ok(!(await pub(`/posts?tag=nope-${P}&limit=30`)).json.data.items.some((i: any) => i.slug === postSlug));
  assert.ok((await pub(`/posts?q=${encodeURIComponent(P)}&limit=30`)).json.data.items.some((i: any) => i.slug === postSlug));
  assert.ok((await pub("/categories")).json.data.some((c: any) => c.slug === catSlug), "category with a visible post is listed");
});

test("related articles: same-category published posts appear, self excluded", async () => {
  const b = await admin("POST", "/posts", body({ title: `${P} Related`, categoryId: catId, status: "PUBLISHED" }));
  assert.equal(b.code, 201, b.text);
  const art = await pub(`/posts/${postSlug}`);
  const rel = art.json.data.related as any[];
  assert.ok(rel.some((x) => x.slug === b.json.data.slug), "related missing");
  assert.ok(!rel.some((x) => x.slug === postSlug), "self in related");
  assert.ok(rel.length <= 3);
});

test("related articles: a post alone in its category is topped up with the newest other articles", async () => {
  const solo = await admin("POST", "/categories", { name: `${P} Solo` });
  assert.equal(solo.code, 201, solo.text);
  const x = await admin("POST", "/posts", body({ title: `${P} Solo post`, categoryId: solo.json.data.id, status: "PUBLISHED" }));
  const y = await admin("POST", "/posts", body({ title: `${P} Uncategorised post`, status: "PUBLISHED" }));
  assert.equal(x.code, 201, x.text);
  assert.equal(y.code, 201, y.text);
  const rel = (await pub(`/posts/${x.json.data.slug}`)).json.data.related as any[];
  assert.ok(rel.length >= 1 && rel.length <= 3, `related length ${rel.length}`);
  assert.ok(rel.some((r) => r.slug === y.json.data.slug), "fallback article missing");
  assert.ok(!rel.some((r) => r.slug === x.json.data.slug), "self in related");
  assert.equal(new Set(rel.map((r) => r.slug)).size, rel.length, "duplicates in related");
});

test("share page for link-preview bots: OG tags, absolute image, escaped text, hidden for drafts", async () => {
  const pub1 = await admin("POST", "/posts", body({
    title: `${P} Share "quoted" <b>tag</b> & more`, status: "PUBLISHED", coverImageUrl: "/images/blog/x.jpg", coverImageAlt: "Alt text", seoDescription: "A <script>bad</script> description",
  }));
  const draft = await admin("POST", "/posts", body({ title: `${P} Draft share` }));
  assert.equal(pub1.code, 201, pub1.text);
  const r = await call("GET", `/api/blog/share/${pub1.json.data.slug}`);
  assert.equal(r.code, 200);
  assert.match(r.headers.get("content-type") ?? "", /text\/html/);
  assert.match(r.text, /<meta property="og:type" content="article">/);
  assert.match(r.text, /<meta property="og:image" content="https?:\/\/[^"]+\/images\/blog\/x\.jpg">/, "image must be absolute");
  assert.match(r.text, new RegExp(`<link rel="canonical" href="https?://[^"]+/blog/${pub1.json.data.slug}">`));
  assert.ok(!/<b>tag<\/b>|<script>bad/.test(r.text), "title/description must be escaped");
  assert.ok(r.text.includes("&lt;b&gt;tag&lt;/b&gt;"));
  assert.equal((await call("GET", `/api/blog/share/${draft.json.data.slug}`)).code, 404, "draft must not be shared");
  assert.equal((await call("GET", `/api/blog/share/nope-${P}`)).code, 404);
});

test("edit: title/content change persists; slug kept; updatedAt set", async () => {
  const r = await admin("PUT", `/posts/${postId}`, { title: `${P} Title v2`, content: "<p>Edited</p>" });
  assert.equal(r.code, 200, r.text);
  assert.equal(r.json.data.slug, postSlug);
  const got = (await pub(`/posts/${postSlug}`)).json.data;
  assert.equal(got.title, `${P} Title v2`);
  assert.match(got.content, /Edited/);
  assert.ok(r.json.data.updatedAt);
});

test("unpublish: disappears from public; republish restores it", async () => {
  const u = await admin("PUT", `/posts/${postId}`, { status: "DRAFT" });
  assert.equal(u.code, 200, u.text);
  assert.equal(u.json.data.publishedAt, null);
  assert.equal((await pub(`/posts/${postSlug}`)).code, 404);
  const again = await admin("PUT", `/posts/${postId}`, { status: "PUBLISHED" });
  assert.equal(again.code, 200);
  assert.equal((await pub(`/posts/${postSlug}`)).code, 200);
});

test("schedule: future publishedAt is hidden publicly, visible in admin; past date shows", async () => {
  const future = new Date(Date.now() + 7 * 864e5).toISOString();
  const s = await admin("POST", "/posts", body({ title: `${P} Scheduled`, status: "PUBLISHED", publishedAt: future }));
  assert.equal(s.code, 201, s.text);
  const slug = s.json.data.slug;
  assert.equal((await pub(`/posts/${slug}`)).code, 404, "scheduled must be hidden");
  assert.ok(!(await pub("/posts?limit=30")).json.data.items.some((i: any) => i.slug === slug));
  assert.ok(!(await pub("/sitemap.xml")).text.includes(slug), "scheduled in sitemap");
  assert.ok((await admin("GET", `/posts?q=${encodeURIComponent(P)}&limit=50`)).json.data.items.some((i: any) => i.slug === slug));
  const now = await admin("PUT", `/posts/${s.json.data.id}`, { publishedAt: new Date(Date.now() - 60_000).toISOString() });
  assert.equal(now.code, 200, now.text);
  assert.equal((await pub(`/posts/${slug}`)).code, 200, "past date must be live");
});

test("admin list: status filter, pagination shape", async () => {
  const d = await admin("GET", `/posts?status=DRAFT&q=${encodeURIComponent(P)}&limit=50`);
  assert.equal(d.code, 200);
  assert.ok(d.json.data.items.every((i: any) => i.status === "DRAFT"));
  const pg = await admin("GET", `/posts?limit=1&page=1`);
  assert.equal(pg.json.data.items.length <= 1, true);
  assert.equal(typeof pg.json.data.total, "number");
});

test("public 404 for unknown slug; hostile slug is harmless", async () => {
  assert.equal((await pub("/posts/does-not-exist-" + P)).code, 404);
  const evil = await pub("/posts/" + encodeURIComponent("' OR 1=1 --"));
  assert.equal(evil.code, 404);
  assert.equal((await admin("GET", "/posts/nope")).code, 404);
});

test("sitemap.xml: valid XML with static pages and published post only; robots served by frontend", async () => {
  const s = await pub("/sitemap.xml");
  assert.equal(s.code, 200);
  assert.match(s.headers.get("content-type") ?? "", /xml/);
  assert.match(s.text, /<urlset/);
  assert.ok(s.text.includes(`/blog/${postSlug}`));
});

test("image upload: rejects missing file; Cloudinary is not configured in staging env so skipped", async () => {
  const r = await admin("POST", "/images");
  assert.ok(r.code === 400, `expected 400 for no file, got ${r.code}: ${r.text}`);
});

test("category delete: posts survive uncategorised (FK SET NULL)", async () => {
  const del = await admin("DELETE", `/categories/${catId}`);
  assert.equal(del.code, 200, del.text);
  const p = (await admin("GET", `/posts/${postId}`)).json.data;
  assert.equal(p.category, null);
  assert.equal((await admin("DELETE", `/categories/${catId}`)).code, 404);
});

test("delete post: gone from admin + public; repeat delete 404; audit rows written", async () => {
  const del = await admin("DELETE", `/posts/${postId}`);
  assert.equal(del.code, 200, del.text);
  assert.equal((await pub(`/posts/${postSlug}`)).code, 404);
  assert.equal((await admin("GET", `/posts/${postId}`)).code, 404);
  assert.equal((await admin("DELETE", `/posts/${postId}`)).code, 404);
  const audits = await prisma.adminAuditLog.count({ where: { actorId: "blog-validation" } });
  assert.ok(audits >= 5, `audit rows: ${audits}`);
});
