import sanitizeHtml from "sanitize-html";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { safeUrl } from "@/modules/admin/adminPanel.validation.js";

export const BLOG_STATUSES = ["DRAFT", "PUBLISHED"] as const;
export type BlogStatusName = (typeof BLOG_STATUSES)[number];

const bad = (message: string) => new ApiError(message, STATUS_CODES.BAD_REQUEST);

/** Removes control characters, trims and caps the length. */
const str = (v: unknown, max: number): string =>
  typeof v === "string" ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max) : "";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_SLUG = 100;
export const MAX_CONTENT_CHARS = 200_000;

export function blogSlugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/['"’]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, MAX_SLUG)
      .replace(/-+$/g, "") || "post"
  );
}

/**
 * The only HTML a blog article may contain. Everything else (scripts, styles, event handlers, iframes, forms,
 * javascript: and data: links) is removed on every save, whatever the browser sent.
 */
export function sanitizeBlogHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ["h2", "h3", "h4", "p", "br", "hr", "strong", "b", "em", "i", "u", "s", "blockquote", "ul", "ol", "li", "a", "img", "code", "pre"],
    allowedAttributes: { a: ["href", "target", "rel"], img: ["src", "alt", "title"] },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["http", "https"] },
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href ?? "";
        const external = /^https?:\/\//i.test(href);
        return { tagName, attribs: { ...attribs, ...(external ? { target: "_blank", rel: "noopener noreferrer" } : {}) } };
      },
    },
  });
}

/** Plain text of an HTML fragment, used to estimate reading time and to build a fallback excerpt. */
export function htmlToText(html: string): string {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} }).replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

/** Whole minutes at about 200 words a minute, never less than 1. */
export function readTimeMinutes(html: string): number {
  const words = htmlToText(html).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export interface BlogInput {
  title?: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  coverImageUrl?: string | null;
  coverImageAlt?: string;
  categoryId?: string | null;
  tags?: string[];
  status?: BlogStatusName;
  publishedAt?: Date | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  ogImageUrl?: string | null;
  canonicalUrl?: string | null;
}

function absoluteUrl(v: unknown, field: string): string | null {
  if (v === undefined || v === null || v === "") return null;
  const s = str(v, 500);
  try {
    const u = new URL(s);
    if (u.protocol === "https:" || u.protocol === "http:") return s;
  } catch {
    /* fall through */
  }
  throw bad(`${field} must be a full http(s) URL.`);
}

function optionalText(v: unknown, max: number): string | null {
  const s = str(v, max);
  return s === "" ? null : s;
}

export function parseTags(v: unknown): string[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw bad("tags must be a list.");
  const out: string[] = [];
  for (const raw of v) {
    const t = str(raw, 30).toLowerCase().replace(/\s+/g, " ");
    if (t && !out.includes(t)) out.push(t);
  }
  if (out.length > 10) throw bad("Use at most 10 tags.");
  return out;
}

/** Validates an admin request body. Unknown fields are ignored; content is sanitised here, not trusted. */
export function parseBlogInput(body: unknown, mode: "create" | "update"): BlogInput {
  const b = (body ?? {}) as Record<string, unknown>;
  const out: BlogInput = {};
  const has = (k: string) => Object.prototype.hasOwnProperty.call(b, k);

  if (mode === "create" || has("title")) {
    const title = str(b.title, 200);
    if (title.length < 3) throw bad("Title must be at least 3 characters.");
    out.title = title;
  }
  if (has("slug") && str(b.slug, MAX_SLUG + 1) !== "") {
    const slug = str(b.slug, MAX_SLUG + 1).toLowerCase();
    if (slug.length > MAX_SLUG || !SLUG_RE.test(slug)) throw bad("Slug may only use lowercase letters, numbers and single hyphens.");
    out.slug = slug;
  }
  if (has("excerpt")) out.excerpt = str(b.excerpt, 400);
  if (has("content")) {
    if (typeof b.content !== "string") throw bad("content must be text.");
    if (b.content.length > MAX_CONTENT_CHARS) throw bad("The article is too long.");
    out.content = sanitizeBlogHtml(b.content);
  }
  if (has("coverImageUrl")) out.coverImageUrl = safeUrl(b.coverImageUrl, "coverImageUrl");
  if (has("coverImageAlt")) out.coverImageAlt = str(b.coverImageAlt, 200);
  if (has("categoryId")) out.categoryId = b.categoryId ? str(b.categoryId, 64) : null;
  if (has("tags")) out.tags = parseTags(b.tags);
  if (has("status")) {
    if (!BLOG_STATUSES.includes(b.status as BlogStatusName)) throw bad("status must be DRAFT or PUBLISHED.");
    out.status = b.status as BlogStatusName;
  }
  if (has("publishedAt")) {
    if (b.publishedAt === null || b.publishedAt === "") out.publishedAt = null;
    else {
      const d = new Date(String(b.publishedAt));
      if (Number.isNaN(d.getTime())) throw bad("publishedAt is not a valid date.");
      out.publishedAt = d;
    }
  }
  if (has("seoTitle")) out.seoTitle = optionalText(b.seoTitle, 120);
  if (has("seoDescription")) out.seoDescription = optionalText(b.seoDescription, 320);
  if (has("ogImageUrl")) out.ogImageUrl = safeUrl(b.ogImageUrl, "ogImageUrl");
  if (has("canonicalUrl")) out.canonicalUrl = absoluteUrl(b.canonicalUrl, "canonicalUrl");
  return out;
}

export function parseCategoryInput(body: unknown): { name: string; slug: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const name = str(b.name, 60);
  if (name.length < 2) throw bad("Category name must be at least 2 characters.");
  return { name, slug: blogSlugify(name) };
}
