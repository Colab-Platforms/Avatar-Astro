import { authRequest } from "@/lib/authClient";

/** Admin blog API (/api/admin/blog). Access is decided by the backend (main admin only). */

export type BlogStatus = "DRAFT" | "PUBLISHED";

export interface AdminBlogRow {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  coverImageUrl: string | null;
  status: BlogStatus;
  publishedAt: string | null;
  tags: string[];
  readTimeMinutes: number;
  authorName: string;
  createdAt: string;
  updatedAt: string | null;
  category: { id: string; name: string; slug: string } | null;
}

export interface AdminBlogPost extends AdminBlogRow {
  content: string;
  coverImageAlt: string;
  seoTitle: string | null;
  seoDescription: string | null;
  ogImageUrl: string | null;
  canonicalUrl: string | null;
}

export interface AdminBlogList {
  items: AdminBlogRow[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminBlogCategory {
  id: string;
  name: string;
  slug: string;
  posts: number;
}

export const MAX_BLOG_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

/** Checks the file in the browser first so the admin gets an instant message instead of a failed upload. */
export function imageProblem(file: File): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return "Use a JPEG, PNG, WebP or AVIF image.";
  if (file.size > MAX_BLOG_IMAGE_BYTES) return "The image must be 10 MB or smaller.";
  return null;
}

export const blogAdminApi = {
  async uploadImage(file: File): Promise<string> {
    const problem = imageProblem(file);
    if (problem) throw new Error(problem);
    const formData = new FormData();
    formData.append("image", file);
    const res = await authRequest<{ url: string }>("/admin/blog/images", { method: "POST", body: formData });
    return res.url;
  },
  getPost(id: string) {
    return authRequest<AdminBlogPost>(`/admin/blog/posts/${id}`);
  },
};

/** Value for a <input type="datetime-local">, in the admin's own time zone. */
export const toLocalInput = (iso: string | null): string =>
  iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
