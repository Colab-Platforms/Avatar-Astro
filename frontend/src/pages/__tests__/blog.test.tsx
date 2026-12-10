import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

vi.mock("@/lib/blogApi", async () => {
  const actual = await vi.importActual<typeof import("@/lib/blogApi")>("@/lib/blogApi");
  return { ...actual, blogApi: { list: vi.fn(), categories: vi.fn(), article: vi.fn() } };
});

import { blogApi, BlogApiError, type BlogArticle as Article, type BlogCard } from "@/lib/blogApi";
import Blog from "../Blog";
import BlogArticle from "../BlogArticle";

const api = vi.mocked(blogApi);

const card = (n: number, over: Partial<BlogCard> = {}): BlogCard => ({
  id: `id${n}`, title: `Article ${n}`, slug: `article-${n}`, excerpt: `Summary ${n}`, coverImageUrl: null, coverImageAlt: "",
  tags: [], publishedAt: "2026-12-01T10:00:00.000Z", readTimeMinutes: 3, authorName: "Bhagya Team", category: null, ...over,
});

const article = (over: Partial<Article> = {}): Article => ({
  ...card(1), content: "<p>Hello reader</p>", seoTitle: null, seoDescription: null, ogImageUrl: null, canonicalUrl: null, updatedAt: null, related: [], ...over,
});

const renderBlog = (path = "/blog") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/:slug" element={<BlogArticle />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  vi.resetAllMocks();
  window.scrollTo = vi.fn() as never;
  api.categories.mockResolvedValue([]);
});

describe("/blog listing", () => {
  it("shows published articles from the API, each linking to its own page", async () => {
    api.list.mockResolvedValue({ items: [card(1), card(2)], total: 2, page: 1, limit: 9, hasMore: false });
    renderBlog();
    expect(await screen.findByRole("link", { name: "Article 1" })).toHaveAttribute("href", "/blog/article-1");
    expect(screen.getByRole("link", { name: "Article 2" })).toHaveAttribute("href", "/blog/article-2");
    expect(screen.queryByRole("button", { name: /load more/i })).toBeNull();
  });

  it("shows a friendly message when there are no articles, and one when the request fails", async () => {
    api.list.mockResolvedValueOnce({ items: [], total: 0, page: 1, limit: 9, hasMore: false });
    const first = renderBlog();
    expect(await screen.findByText(/new articles are on the way/i)).toBeInTheDocument();
    first.unmount();

    api.list.mockRejectedValueOnce(new BlogApiError("x", 500));
    renderBlog();
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not load the articles/i);
  });

  it("loads the next page when asked, without repeating articles", async () => {
    api.list
      .mockResolvedValueOnce({ items: [card(1)], total: 2, page: 1, limit: 1, hasMore: true })
      .mockResolvedValueOnce({ items: [card(1), card(2)], total: 2, page: 2, limit: 1, hasMore: false });
    renderBlog();
    fireEvent.click(await screen.findByRole("button", { name: /load more/i }));
    expect(await screen.findByRole("link", { name: "Article 2" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Article 1" })).toHaveLength(1);
    expect(api.list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
  });

  it("filters by category through the API", async () => {
    api.categories.mockResolvedValue([{ name: "Vedic", slug: "vedic", posts: 1 }]);
    api.list.mockResolvedValue({ items: [card(1)], total: 1, page: 1, limit: 9, hasMore: false });
    renderBlog();
    fireEvent.click(await screen.findByRole("button", { name: "Vedic" }));
    await waitFor(() => expect(api.list).toHaveBeenLastCalledWith(expect.objectContaining({ category: "vedic" }), expect.anything()));
    expect(screen.getByRole("button", { name: "Vedic" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("/blog/:slug article", () => {
  it("renders the article and keeps scripts and event handlers out of the page", async () => {
    api.article.mockResolvedValue(article({ content: '<h2>Heading</h2><p onclick="steal()">Safe text</p><script>window.__pwned = true</script><img src="x" onerror="window.__pwned2 = true">' }));
    const { container } = renderBlog("/blog/article-1");
    expect(await screen.findByRole("heading", { level: 1, name: "Article 1" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Heading" })).toBeInTheDocument();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("[onclick],[onerror]")).toBeNull();
    expect((window as unknown as Record<string, unknown>).__pwned).toBeUndefined();
  });

  it("sets the page title, description, canonical link and structured data, and clears them on leaving", async () => {
    api.article.mockResolvedValue(article({ seoTitle: "Custom SEO title", seoDescription: "Custom description", coverImageUrl: "https://img.test/c.jpg" }));
    const { unmount } = renderBlog("/blog/article-1");
    await screen.findByRole("heading", { level: 1 });
    expect(document.title).toBe("Custom SEO title | Bhagya");
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute("content", "Custom description");
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute("href", `${window.location.origin}/blog/article-1`);
    expect(document.querySelector('meta[property="og:image"]')).toHaveAttribute("content", "https://img.test/c.jpg");
    const ld = JSON.parse(document.getElementById("seo-jsonld")!.textContent!);
    expect(ld["@type"]).toBe("BlogPosting");
    expect(ld.headline).toBe("Article 1");
    unmount();
    expect(document.getElementById("seo-jsonld")).toBeNull();
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
  });

  it("uses an explicit canonical URL when the admin set one", async () => {
    api.article.mockResolvedValue(article({ canonicalUrl: "https://other.example/original" }));
    renderBlog("/blog/article-1");
    await screen.findByRole("heading", { level: 1 });
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute("href", "https://other.example/original");
  });

  it("says so when the article does not exist, and offers a way back", async () => {
    api.article.mockRejectedValue(new BlogApiError("Article not found", 404));
    renderBlog("/blog/missing");
    expect(await screen.findByRole("heading", { name: /article not found/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /browse articles/i })).toHaveAttribute("href", "/blog");
  });

  it("shows related articles", async () => {
    api.article.mockResolvedValue(article({ related: [card(2)] }));
    renderBlog("/blog/article-1");
    expect(await screen.findByRole("heading", { name: /keep reading/i })).toBeInTheDocument();
    // Listed twice: in the sidebar ("More to read") and in "Keep reading". Both must open the same article.
    const links = screen.getAllByRole("link", { name: "Article 2" });
    expect(links).toHaveLength(2);
    for (const l of links) expect(l).toHaveAttribute("href", "/blog/article-2");
  });
});
