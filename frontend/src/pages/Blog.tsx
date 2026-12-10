import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, X } from "lucide-react";
import BlogCardView from "@/components/BlogCardView";
import { blogApi, type BlogCard, type BlogCategoryInfo } from "@/lib/blogApi";
import { useSeo } from "@/hooks/useSeo";

const PAGE_SIZE = 9;

const Blog = () => {
  const [params, setParams] = useSearchParams();
  const category = params.get("category") ?? "";
  const tag = params.get("tag") ?? "";
  const q = params.get("q") ?? "";

  const [search, setSearch] = useState(q);
  const [categories, setCategories] = useState<BlogCategoryInfo[]>([]);
  const [items, setItems] = useState<BlogCard[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useSeo({
    title: "Blog | Bhagya",
    description: "Articles on Vedic astrology, Kundali, Tarot and daily guidance from the Bhagya team.",
    canonical: `${window.location.origin}/blog`,
  });

  const update = (next: Record<string, string>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    setParams(p, { replace: true });
  };

  // Typing waits a moment before searching, so each keystroke does not hit the server.
  useEffect(() => {
    const id = setTimeout(() => { if (search.trim() !== q) update({ q: search.trim() }); }, 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    const c = new AbortController();
    blogApi.categories(c.signal).then(setCategories).catch(() => {});
    return () => c.abort();
  }, []);

  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setError(null);
    setPage(1);
    blogApi
      .list({ page: 1, limit: PAGE_SIZE, q, category, tag }, c.signal)
      .then((d) => { setItems(d.items); setHasMore(d.hasMore); })
      .catch((e) => { if (e?.name !== "AbortError") setError("We could not load the articles. Please try again."); })
      .finally(() => { if (!c.signal.aborted) setLoading(false); });
    return () => c.abort();
  }, [q, category, tag]);

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const d = await blogApi.list({ page: page + 1, limit: PAGE_SIZE, q, category, tag });
      setItems((prev) => [...prev, ...d.items.filter((n) => !prev.some((p) => p.id === n.id))]);
      setPage(d.page);
      setHasMore(d.hasMore);
    } catch {
      setError("We could not load more articles. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  };

  const filtered = Boolean(q || category || tag);
  const chip = (active: boolean) =>
    `rounded-full border px-4 py-1.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#592209] ${active ? "border-[#592209] bg-[#592209] text-[#F5E9D6]" : "border-[#592209]/30 bg-white/60 text-[#301607] hover:bg-[#F5E9D6]"}`;

  return (
    <div className="relative z-10 min-h-screen pb-12 pt-24">
      <div className="container mx-auto px-4">
        <div className="mb-10 text-center">
          <h1 className="mb-4 font-display text-4xl text-glow text-primary md:text-5xl lg:text-6xl">Celestial Blog</h1>
          <p className="mx-auto max-w-2xl text-muted-foreground">Explore the wisdom of the stars through our curated articles and guides</p>
        </div>

        <div className="mx-auto mb-6 flex max-w-xl items-center gap-2 rounded-full border border-[#592209]/30 bg-white/70 px-4 py-2">
          <Search className="h-4 w-4 text-[#6B4A37]" aria-hidden="true" />
          <label htmlFor="blog-search" className="sr-only">Search articles</label>
          <input
            id="blog-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={100}
            placeholder="Search articles" className="w-full bg-transparent text-sm text-[#301607] placeholder:text-[#6B4A37] focus:outline-none"
          />
          {search && <button type="button" aria-label="Clear search" onClick={() => { setSearch(""); update({ q: "" }); }}><X className="h-4 w-4 text-[#6B4A37]" /></button>}
        </div>

        {(categories.length > 0 || tag) && (
          <div className="mb-8 flex flex-wrap justify-center gap-2" role="group" aria-label="Filter by category">
            <button type="button" className={chip(!category && !tag)} aria-pressed={!category && !tag} onClick={() => update({ category: "", tag: "" })}>All</button>
            {categories.map((c) => (
              <button key={c.slug} type="button" className={chip(category === c.slug)} aria-pressed={category === c.slug} onClick={() => update({ category: c.slug, tag: "" })}>{c.name}</button>
            ))}
            {tag && <button type="button" className={chip(true)} onClick={() => update({ tag: "" })} aria-label={`Remove tag filter ${tag}`}>#{tag} <X className="ml-1 inline h-3 w-3" /></button>}
          </div>
        )}

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading articles">
            {Array.from({ length: 3 }, (_, i) => <div key={i} className="h-80 animate-pulse rounded-2xl bg-[#F5E9D6]" />)}
          </div>
        ) : error && items.length === 0 ? (
          <p role="alert" className="py-16 text-center text-muted-foreground">{error}</p>
        ) : items.length === 0 ? (
          <p className="py-16 text-center text-muted-foreground">
            {filtered ? "No articles match your search." : "New articles are on the way. Please check back soon."}
          </p>
        ) : (
          <>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {items.map((post) => <BlogCardView key={post.id} post={post} />)}
            </div>
            {error && <p role="alert" className="mt-6 text-center text-sm text-red-700">{error}</p>}
            {hasMore && (
              <div className="mt-10 text-center">
                <button type="button" onClick={loadMore} disabled={loadingMore} className="rounded-full bg-[#592209] px-8 py-3 text-sm font-semibold uppercase tracking-wider text-[#F5E9D6] transition hover:bg-[#461B07] disabled:opacity-60">
                  {loadingMore ? "Loading…" : "Load more"}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Blog;
