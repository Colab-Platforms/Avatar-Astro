import { Router, Request, Response, NextFunction } from "express";
import prisma from "@root/prisma.js";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { sendResponse } from "@/utils/responseUtils.js";
import { uploadSingleImage } from "@/middleware/upload.js";
import { uploadImageBufferWithRetry } from "@/config/cloudinary.js";
import { writeAudit } from "@/modules/admin/audit.js";
import type { MainAdminRequest } from "@/middleware/mainAdmin.js";
import { blogSlugify, htmlToText, parseBlogInput, parseCategoryInput, readTimeMinutes, BLOG_STATUSES, MAX_SLUG } from "./blog.validation.js";

// Mounted under /api/admin/blog, which already applies the main-admin guard (SUPERADMIN, re-checked in the database).

const wrap =
  (fn: (req: MainAdminRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req as MainAdminRequest, res).catch(next);

const notFound = (what: string) => new ApiError(`${what} not found`, STATUS_CODES.NOT_FOUND);
const bad = (m: string) => new ApiError(m, STATUS_CODES.BAD_REQUEST);
const conflict = (m: string) => new ApiError(m, STATUS_CODES.CONFLICT);
const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === "P2002";

const LIST_SELECT = {
  id: true, title: true, slug: true, excerpt: true, coverImageUrl: true, status: true, publishedAt: true,
  tags: true, readTimeMinutes: true, authorName: true, createdAt: true, updatedAt: true,
  category: { select: { id: true, name: true, slug: true } },
} as const;

/** "my-title", then "my-title-2", "my-title-3"... until one is free. */
async function freeSlug(base: string, ignoreId?: string): Promise<string> {
  for (let n = 1; n < 50; n++) {
    const candidate = n === 1 ? base : `${base.slice(0, MAX_SLUG - String(n).length - 1)}-${n}`;
    const taken = await prisma.blogPost.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!taken || taken.id === ignoreId) return candidate;
  }
  return `${base.slice(0, MAX_SLUG - 7)}-${Math.random().toString(36).slice(2, 7)}`;
}

async function assertCategory(categoryId: string | null | undefined) {
  if (!categoryId) return;
  const c = await prisma.blogCategory.findUnique({ where: { id: categoryId }, select: { id: true } });
  if (!c) throw bad("That category does not exist.");
}

export function createBlogAdminRouter(): Router {
  const router = Router();

  // ── Posts ──────────────────────────────────────────────────────────────────
  router.get(
    "/posts",
    wrap(async (req, res) => {
      const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
      const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit ?? "20"), 10) || 20));
      const where: Record<string, unknown> = {};
      if (BLOG_STATUSES.includes(req.query.status as never)) where.status = req.query.status;
      const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
      if (q) where.OR = [{ title: { contains: q, mode: "insensitive" } }, { slug: { contains: q, mode: "insensitive" } }];
      const [items, total] = await Promise.all([
        prisma.blogPost.findMany({ where, orderBy: [{ createdAt: "desc" }], skip: (page - 1) * limit, take: limit, select: LIST_SELECT }),
        prisma.blogPost.count({ where }),
      ]);
      sendResponse(res, true, { items, total, page, limit });
    }),
  );

  router.get(
    "/posts/:id",
    wrap(async (req, res) => {
      const post = await prisma.blogPost.findUnique({ where: { id: req.params.id }, include: { category: { select: { id: true, name: true, slug: true } } } });
      if (!post) throw notFound("Post");
      sendResponse(res, true, post);
    }),
  );

  router.post(
    "/posts",
    wrap(async (req, res) => {
      const input = parseBlogInput(req.body, "create");
      await assertCategory(input.categoryId);
      const content = input.content ?? "";
      const publishing = input.status === "PUBLISHED";
      if (publishing && !htmlToText(content)) throw bad("Write the article before publishing it.");
      const slug = await freeSlug(input.slug ?? blogSlugify(input.title!));
      if (input.slug && slug !== input.slug) throw conflict("That slug is already used by another article.");
      const excerpt = input.excerpt || htmlToText(content).slice(0, 160);
      try {
        const post = await prisma.$transaction(async (tx) => {
          const created = await tx.blogPost.create({
            data: {
              title: input.title!, slug, excerpt, content,
              coverImageUrl: input.coverImageUrl ?? null, coverImageAlt: input.coverImageAlt ?? "",
              categoryId: input.categoryId ?? null, tags: input.tags ?? [],
              status: input.status ?? "DRAFT",
              publishedAt: publishing ? (input.publishedAt ?? new Date()) : null,
              seoTitle: input.seoTitle ?? null, seoDescription: input.seoDescription ?? null,
              ogImageUrl: input.ogImageUrl ?? null, canonicalUrl: input.canonicalUrl ?? null,
              authorId: req.user!.id, readTimeMinutes: readTimeMinutes(content),
            },
          });
          await writeAudit(req, { action: "blog.create", entityType: "blog", entityId: created.id, summary: `Created blog "${created.title}" (${created.status})` }, tx);
          return created;
        });
        sendResponse(res, true, post, "Article created", STATUS_CODES.CREATED);
      } catch (e) {
        if (isUniqueViolation(e)) throw conflict("That slug is already used by another article.");
        throw e;
      }
    }),
  );

  router.put(
    "/posts/:id",
    wrap(async (req, res) => {
      const existing = await prisma.blogPost.findUnique({ where: { id: req.params.id } });
      if (!existing) throw notFound("Post");
      const input = parseBlogInput(req.body, "update");
      if ("categoryId" in input) await assertCategory(input.categoryId);

      const data: Record<string, unknown> = { ...input };
      if (input.slug && input.slug !== existing.slug) {
        const taken = await prisma.blogPost.findUnique({ where: { slug: input.slug }, select: { id: true } });
        if (taken && taken.id !== existing.id) throw conflict("That slug is already used by another article.");
      }
      const content = input.content ?? existing.content;
      if (input.content !== undefined) data.readTimeMinutes = readTimeMinutes(content);
      if (input.excerpt === "" || (input.excerpt === undefined && !existing.excerpt && input.content !== undefined)) {
        data.excerpt = htmlToText(content).slice(0, 160);
      }

      const nextStatus = input.status ?? existing.status;
      if (nextStatus === "PUBLISHED") {
        if (!htmlToText(content)) throw bad("Write the article before publishing it.");
        // First publish stamps "now" unless the admin chose a date (a future date schedules it).
        if (input.publishedAt === undefined && existing.status !== "PUBLISHED") data.publishedAt = new Date();
        if (input.publishedAt === null) data.publishedAt = new Date();
      } else {
        data.publishedAt = null;
      }

      const statusChanged = input.status !== undefined && input.status !== existing.status;
      try {
        const post = await prisma.$transaction(async (tx) => {
          const updated = await tx.blogPost.update({ where: { id: existing.id }, data });
          await writeAudit(req, {
            action: statusChanged ? (updated.status === "PUBLISHED" ? "blog.publish" : "blog.unpublish") : "blog.update",
            entityType: "blog", entityId: updated.id,
            summary: `${statusChanged ? (updated.status === "PUBLISHED" ? "Published" : "Unpublished") : "Updated"} blog "${updated.title}"`,
          }, tx);
          return updated;
        });
        sendResponse(res, true, post, "Article updated");
      } catch (e) {
        if (isUniqueViolation(e)) throw conflict("That slug is already used by another article.");
        throw e;
      }
    }),
  );

  router.delete(
    "/posts/:id",
    wrap(async (req, res) => {
      const existing = await prisma.blogPost.findUnique({ where: { id: req.params.id } });
      if (!existing) throw notFound("Post");
      await prisma.$transaction(async (tx) => {
        await tx.blogPost.delete({ where: { id: existing.id } });
        await writeAudit(req, { action: "blog.delete", entityType: "blog", entityId: existing.id, summary: `Deleted blog "${existing.title}"` }, tx);
      });
      sendResponse(res, true, { id: existing.id }, "Article deleted");
    }),
  );

  // ── Categories ─────────────────────────────────────────────────────────────
  router.get(
    "/categories",
    wrap(async (_req, res) => {
      const categories = await prisma.blogCategory.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { posts: true } } } });
      sendResponse(res, true, { items: categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug, posts: c._count.posts })) });
    }),
  );

  router.post(
    "/categories",
    wrap(async (req, res) => {
      const input = parseCategoryInput(req.body);
      try {
        const category = await prisma.$transaction(async (tx) => {
          const created = await tx.blogCategory.create({ data: input });
          await writeAudit(req, { action: "blog.category.create", entityType: "blog-category", entityId: created.id, summary: `Created blog category "${created.name}"` }, tx);
          return created;
        });
        sendResponse(res, true, category, "Category created", STATUS_CODES.CREATED);
      } catch (e) {
        if (isUniqueViolation(e)) throw conflict("A category with that name already exists.");
        throw e;
      }
    }),
  );

  router.delete(
    "/categories/:id",
    wrap(async (req, res) => {
      const existing = await prisma.blogCategory.findUnique({ where: { id: req.params.id } });
      if (!existing) throw notFound("Category");
      // Articles in it keep existing and simply become uncategorised (onDelete: SetNull).
      await prisma.$transaction(async (tx) => {
        await tx.blogCategory.delete({ where: { id: existing.id } });
        await writeAudit(req, { action: "blog.category.delete", entityType: "blog-category", entityId: existing.id, summary: `Deleted blog category "${existing.name}"` }, tx);
      });
      sendResponse(res, true, { id: existing.id }, "Category deleted");
    }),
  );

  // ── Images ─────────────────────────────────────────────────────────────────
  // One image per request on the `image` field. Not tied to a post, so the editor can upload before the first save.
  router.post(
    "/images",
    uploadSingleImage,
    wrap(async (req, res) => {
      const file = (req as Request & { file?: { buffer: Buffer } }).file;
      if (!file) throw bad("Choose an image to upload.");
      const uploaded = await uploadImageBufferWithRetry(file.buffer, "bhagya/blog");
      sendResponse(res, true, { url: uploaded.url, publicId: uploaded.publicId }, "Image uploaded", STATUS_CODES.CREATED);
    }),
  );

  return router;
}
