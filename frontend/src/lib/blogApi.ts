import { API_BASE_URL } from "@/lib/api";

/** The API root always ends in /api; a local .env may give only the host (e.g. http://localhost:5001). */
const BLOG_API_BASE = (() => {
  const base = API_BASE_URL.replace(/\/+$/, "");
  return /\/api$/.test(base) ? base : `${base}/api`;
})();

/** Public, read-only blog API (/api/blog). Only published articles are ever returned by the server. */

export interface BlogCard {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  coverImageUrl: string | null;
  coverImageAlt: string;
  tags: string[];
  publishedAt: string | null;
  readTimeMinutes: number;
  authorName: string;
  category: { name: string; slug: string } | null;
}

export interface BlogArticle extends BlogCard {
  /** Sanitised HTML. Still run through DOMPurify before rendering. */
  content: string;
  seoTitle: string | null;
  seoDescription: string | null;
  ogImageUrl: string | null;
  canonicalUrl: string | null;
  updatedAt: string | null;
  related: BlogCard[];
}

export interface BlogList {
  items: BlogCard[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface BlogCategoryInfo {
  name: string;
  slug: string;
  posts: number;
}

export class BlogApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "BlogApiError";
  }
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BLOG_API_BASE}/blog${path}`, { signal });
  } catch (e) {
    if ((e as Error)?.name === "AbortError") throw e;
    throw new BlogApiError("Could not reach the server.", 0);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) throw new BlogApiError(body?.error ?? `Request failed (${res.status})`, res.status);
  return body.data as T;
}

export const blogApi = {
  list(params: { page?: number; limit?: number; q?: string; category?: string; tag?: string }, signal?: AbortSignal) {
    const qs = new URLSearchParams();
    qs.set("page", String(params.page ?? 1));
    qs.set("limit", String(params.limit ?? 9));
    if (params.q?.trim()) qs.set("q", params.q.trim());
    if (params.category) qs.set("category", params.category);
    if (params.tag) qs.set("tag", params.tag);
    return get<BlogList>(`/posts?${qs.toString()}`, signal);
  },
  categories(signal?: AbortSignal) {
    return get<BlogCategoryInfo[]>("/categories", signal);
  },
  article(slug: string, signal?: AbortSignal) {
    return get<BlogArticle>(`/posts/${encodeURIComponent(slug)}`, signal);
  },
};

export const formatBlogDate = (iso: string | null): string =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";
