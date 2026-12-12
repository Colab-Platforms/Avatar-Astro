import { Router, Request, Response } from "express";
import prisma from "@root/prisma.js";
import { createRateLimiter } from "@/utils/rateLimit.js";

/**
 * Public, read-only blog endpoints. Only PUBLISHED posts whose publish date has arrived are ever returned,
 * so drafts and scheduled posts cannot leak through a guessed slug.
 */
const SITE_URL = (process.env.SITE_URL || "https://www.mybhagya.in").replace(/\/+$/, "");

const visible = () => ({ status: "PUBLISHED" as const, publishedAt: { lte: new Date() } });

const CARD_SELECT = {
  id: true, title: true, slug: true, excerpt: true, coverImageUrl: true, coverImageAlt: true, tags: true,
  publishedAt: true, readTimeMinutes: true, authorName: true,
  category: { select: { name: true, slug: true } },
} as const;

const escapeXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const STATIC_PAGES = ["/", "/blog", "/tarot", "/astrologers", "/shop", "/about", "/contact", "/faq", "/compatibility"];

export function createBlogPublicRouter(): Router {
  const router = Router();
  router.use(createRateLimiter({ windowMs: 60_000, max: 120 }));

  const cache = (res: Response) => res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");

  router.get("/posts", async (req: Request, res: Response) => {
    cache(res);
    try {
      const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
      const limit = Math.min(30, Math.max(1, Number.parseInt(String(req.query.limit ?? "9"), 10) || 9));
      const where: Record<string, unknown> = { ...visible() };
      if (typeof req.query.category === "string" && req.query.category) where.category = { slug: req.query.category.slice(0, 100) };
      if (typeof req.query.tag === "string" && req.query.tag) where.tags = { has: req.query.tag.toLowerCase().slice(0, 30) };
      const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
      if (q) where.OR = [{ title: { contains: q, mode: "insensitive" } }, { excerpt: { contains: q, mode: "insensitive" } }];
      const [items, total] = await Promise.all([
        prisma.blogPost.findMany({ where, orderBy: [{ publishedAt: "desc" }], skip: (page - 1) * limit, take: limit, select: CARD_SELECT }),
        prisma.blogPost.count({ where }),
      ]);
      res.json({ success: true, data: { items, total, page, limit, hasMore: page * limit < total } });
    } catch (e) {
      console.error("[blog] list failed:", (e as Error)?.message);
      res.json({ success: true, data: { items: [], total: 0, page: 1, limit: 9, hasMore: false } });
    }
  });

  router.get("/categories", async (_req: Request, res: Response) => {
    cache(res);
    try {
      const cats = await prisma.blogCategory.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { posts: { where: visible() } } } } });
      res.json({ success: true, data: cats.filter((c) => c._count.posts > 0).map((c) => ({ name: c.name, slug: c.slug, posts: c._count.posts })) });
    } catch (e) {
      console.error("[blog] categories failed:", (e as Error)?.message);
      res.json({ success: true, data: [] });
    }
  });

  router.get("/sitemap.xml", async (_req: Request, res: Response) => {
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    let posts: { slug: string; updatedAt: Date | null; publishedAt: Date | null }[] = [];
    try {
      posts = await prisma.blogPost.findMany({ where: visible(), orderBy: { publishedAt: "desc" }, take: 5000, select: { slug: true, updatedAt: true, publishedAt: true } });
    } catch (e) {
      console.error("[blog] sitemap failed:", (e as Error)?.message);
    }
    const urls = [
      ...STATIC_PAGES.map((p) => `<url><loc>${escapeXml(SITE_URL + p)}</loc></url>`),
      ...posts.map((p) => `<url><loc>${escapeXml(`${SITE_URL}/blog/${p.slug}`)}</loc><lastmod>${(p.updatedAt ?? p.publishedAt ?? new Date()).toISOString()}</lastmod></url>`),
    ];
    res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`);
  });

  /**
   * Server-rendered share page for link-preview crawlers (WhatsApp, Facebook, X, LinkedIn, Telegram, Slack...).
   * They do not run JavaScript, so the single-page app cannot give them per-article tags. The frontend host rewrites
   * /blog/:slug here only for those user agents; people always get the normal app.
   */
  router.get("/share/:slug", async (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300");
    try {
      const post = await prisma.blogPost.findFirst({
        where: { slug: req.params.slug, ...visible() },
        select: { title: true, slug: true, excerpt: true, coverImageUrl: true, coverImageAlt: true, seoTitle: true, seoDescription: true, ogImageUrl: true, canonicalUrl: true, publishedAt: true, updatedAt: true, authorName: true },
      });
      if (!post) return res.status(404).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Article not found | Bhagya</title></head><body><p>Article not found.</p></body></html>`);
      const abs = (u: string | null) => (u ? (u.startsWith("/") ? SITE_URL + u : u) : null);
      const title = post.seoTitle || post.title;
      const description = post.seoDescription || post.excerpt;
      const pageUrl = `${SITE_URL}/blog/${post.slug}`;
      const canonical = post.canonicalUrl || pageUrl;
      const image = abs(post.ogImageUrl) || abs(post.coverImageUrl);
      const e = escapeXml;
      const ld = JSON.stringify({
        "@context": "https://schema.org", "@type": "BlogPosting", headline: post.title, description, mainEntityOfPage: canonical,
        ...(image ? { image: [image] } : {}), author: { "@type": "Organization", name: post.authorName },
        publisher: { "@type": "Organization", name: "Bhagya", logo: { "@type": "ImageObject", url: `${SITE_URL}/bhagya-logo.png` } },
        ...(post.publishedAt ? { datePublished: post.publishedAt.toISOString() } : {}), dateModified: (post.updatedAt ?? post.publishedAt ?? new Date()).toISOString(),
      }).replace(/</g, "\\u003c");
      res.send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${e(title)} | Bhagya</title>
<meta name="description" content="${e(description)}"><link rel="canonical" href="${e(canonical)}">
<meta property="og:site_name" content="Bhagya"><meta property="og:type" content="article"><meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}"><meta property="og:url" content="${e(pageUrl)}">
${image ? `<meta property="og:image" content="${e(image)}"><meta property="og:image:alt" content="${e(post.coverImageAlt || post.title)}">` : ""}
<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}"><meta name="twitter:title" content="${e(title)}"><meta name="twitter:description" content="${e(description)}">${image ? `<meta name="twitter:image" content="${e(image)}">` : ""}
${post.publishedAt ? `<meta property="article:published_time" content="${post.publishedAt.toISOString()}">` : ""}
<script type="application/ld+json">${ld}</script></head>
<body><article><h1>${e(post.title)}</h1><p>${e(post.excerpt)}</p><p><a href="${e(pageUrl)}">Read the full article on Bhagya</a></p></article></body></html>`);
    } catch (err) {
      console.error("[blog] share page failed:", (err as Error)?.message);
      res.status(500).send("Could not load the article");
    }
  });

  router.get("/posts/:slug", async (req: Request, res: Response) => {
    cache(res);
    try {
      const post = await prisma.blogPost.findFirst({
        where: { slug: req.params.slug, ...visible() },
        select: { ...CARD_SELECT, content: true, seoTitle: true, seoDescription: true, ogImageUrl: true, canonicalUrl: true, updatedAt: true, categoryId: true },
      });
      if (!post) return res.status(404).json({ success: false, error: "Article not found" });
      const { categoryId, ...article } = post;
      // Same category first; if that gives fewer than three, top up with the newest other articles so a post in a small category still has something to read next.
      const related = categoryId
        ? await prisma.blogPost.findMany({
            where: { ...visible(), id: { not: post.id }, categoryId },
            orderBy: { publishedAt: "desc" }, take: 3, select: CARD_SELECT,
          })
        : [];
      if (related.length < 3) {
        const more = await prisma.blogPost.findMany({
          where: { ...visible(), id: { notIn: [post.id, ...related.map((r) => r.id)] } },
          orderBy: { publishedAt: "desc" }, take: 3 - related.length, select: CARD_SELECT,
        });
        related.push(...more);
      }
      res.json({ success: true, data: { ...article, related } });
    } catch (e) {
      console.error("[blog] article failed:", (e as Error)?.message);
      res.status(500).json({ success: false, error: "Could not load the article" });
    }
  });

  return router;
}
