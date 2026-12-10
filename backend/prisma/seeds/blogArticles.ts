/**
 * Seeds the four December 2026 blog articles through the real blog admin router (same validation, sanitising,
 * read-time and audit logic as the admin panel). Idempotent: existing slugs and categories are skipped.
 *
 * Refuses to run unless BLOG_SEED_EXPECT_ENDPOINT is set and appears in DATABASE_URL's host, so it can never be pointed
 * at the wrong database by accident:
 *   BLOG_SEED_EXPECT_ENDPOINT=ep-xxxx npx tsx prisma/seeds/blogArticles.ts
 */
import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import prisma from "../../prisma.js";
import { createBlogAdminRouter } from "../../src/modules/blog/blog.admin.route.js";
import { errorHandler } from "../../src/middleware/errorHandler.js";
import { blogArticles, BLOG_CATEGORIES } from "./data/blogArticles.js";

const expected = process.env.BLOG_SEED_EXPECT_ENDPOINT;
const host = /@([^/:?]+)/.exec(process.env.DATABASE_URL ?? "")?.[1] ?? "";
if (!expected || !host.includes(expected)) {
  console.error("Refusing to run: DATABASE_URL endpoint does not match BLOG_SEED_EXPECT_ENDPOINT.");
  process.exit(1);
}
console.log(`[seed] target endpoint verified: ${host}`);

const words = (html: string) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;

async function main() {
  const app = express();
  app.use(express.json());
  app.use(
    "/admin/blog",
    (req, _res, next) => {
      (req as any).user = { id: "blog-seed", role: "SUPERADMIN" };
      (req as any).adminEmail = "blog-seed@system";
      next();
    },
    createBlogAdminRouter(),
  );
  app.use(errorHandler);
  const server: Server = await new Promise((r) => {
    const s = app.listen(0, "127.0.0.1", () => r(s));
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/admin/blog`;
  const api = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(base + path, { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
    return { code: res.status, json: (await res.json()) as any };
  };

  try {
    const existing = (await api("GET", "/categories")).json.data.items as { id: string; name: string }[];
    const catId = new Map(existing.map((c) => [c.name, c.id]));
    for (const name of BLOG_CATEGORIES) {
      if (catId.has(name)) { console.log(`[seed] category exists: ${name}`); continue; }
      const r = await api("POST", "/categories", { name });
      if (r.code !== 201) throw new Error(`category ${name}: ${r.code} ${JSON.stringify(r.json)}`);
      catId.set(name, r.json.data.id);
      console.log(`[seed] category created: ${name}`);
    }

    for (const a of blogArticles) {
      if (await prisma.blogPost.findUnique({ where: { slug: a.slug }, select: { id: true } })) {
        console.log(`[seed] article exists, skipped: ${a.slug}`);
        continue;
      }
      const r = await api("POST", "/posts", {
        title: a.title, slug: a.slug, excerpt: a.excerpt, content: a.content.trim(), categoryId: catId.get(a.category),
        tags: a.tags, coverImageUrl: a.coverImageUrl, coverImageAlt: a.coverImageAlt, status: "PUBLISHED", publishedAt: a.publishedAt,
        seoTitle: a.seoTitle, seoDescription: a.seoDescription,
      });
      if (r.code !== 201) throw new Error(`article ${a.slug}: ${r.code} ${JSON.stringify(r.json)}`);
      console.log(`[seed] article created: /blog/${r.json.data.slug}  (${words(r.json.data.content)} words, ${r.json.data.readTimeMinutes} min read, published ${r.json.data.publishedAt})`);
    }
  } finally {
    await new Promise((r) => server.close(r));
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error("[seed] failed:", e);
  process.exit(1);
});
