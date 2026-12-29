import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import DOMPurify from "dompurify";
import { ArrowLeft, Calendar, Clock, User } from "lucide-react";
import BlogCardView from "@/components/BlogCardView";
import { blogApi, BlogApiError, formatBlogDate, type BlogArticle as Article } from "@/lib/blogApi";
import { useSeo } from "@/hooks/useSeo";

const PROSE_CSS = `
.blog-prose{color:#45232a;font-size:1.125rem;line-height:1.8;overflow-wrap:anywhere}
.blog-prose>*+*{margin-top:1.1em}
.blog-prose h2{font-size:1.65rem;line-height:1.3;font-weight:700;color:#54202e;margin-top:1.9em;scroll-margin-top:6.5rem}
.blog-prose h3{font-size:1.3rem;line-height:1.35;font-weight:700;color:#54202e;margin-top:1.6em}
.blog-prose h4{font-size:1.1rem;font-weight:700;color:#54202e;margin-top:1.4em}
.blog-prose ul{list-style:disc;padding-left:1.5em}
.blog-prose ol{list-style:decimal;padding-left:1.5em}
.blog-prose li+li{margin-top:.35em}
.blog-prose a{color:#8a3a0a;text-decoration:underline;text-underline-offset:3px}
.blog-prose blockquote{border-left:4px solid #B96F58;background:rgba(185, 111, 88,.1);padding:.7em 1.1em;border-radius:0 12px 12px 0;font-style:italic}
.blog-prose img{max-width:100%;height:auto;border-radius:14px;margin-inline:auto}
.blog-prose hr{border:0;border-top:1px solid rgba(84, 32, 46,.25);margin:2em 0}
.blog-prose code{background:rgba(84, 32, 46,.08);padding:.1em .35em;border-radius:6px;font-size:.92em}
.blog-prose pre{background:#2A0F04;color:#FCEAE1;padding:1em;border-radius:12px;overflow-x:auto}
.blog-prose pre code{background:none;padding:0}
`;

const BlogArticle = () => {
  const { slug = "" } = useParams();
  const [article, setArticle] = useState<Article | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");

  useEffect(() => {
    const c = new AbortController();
    setState("loading");
    setArticle(null);
    window.scrollTo(0, 0);
    blogApi
      .article(slug, c.signal)
      .then((a) => { setArticle(a); setState("ready"); })
      .catch((e) => { if (e?.name !== "AbortError") setState(e instanceof BlogApiError && e.status === 404 ? "missing" : "error"); });
    return () => c.abort();
  }, [slug]);

  // Defence in depth: the server already sanitised this HTML, and it is cleaned again before it reaches the page.
  // Headings get ids so the "In this article" list can jump to them; the result is sanitised a second time after that.
  const { html, toc } = useMemo(() => {
    if (!article) return { html: "", toc: [] as { id: string; text: string }[] };
    const opts = { USE_PROFILES: { html: true }, ADD_ATTR: ["target", "rel"], FORBID_TAGS: ["style", "form", "input", "iframe"] };
    const doc = new DOMParser().parseFromString(DOMPurify.sanitize(article.content, opts), "text/html");
    const used = new Set<string>();
    const items: { id: string; text: string }[] = [];
    doc.body.querySelectorAll("h2").forEach((h, i) => {
      const text = (h.textContent || "").trim();
      let id = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || `section-${i + 1}`;
      while (used.has(id)) id = `${id}-${i + 1}`;
      used.add(id);
      h.id = id;
      if (text) items.push({ id, text });
    });
    return { html: DOMPurify.sanitize(doc.body.innerHTML, opts), toc: items };
  }, [article]);

  // The app resets scroll on navigation, so jump to the heading ourselves (offset for the fixed header).
  const jumpTo = (e: React.MouseEvent, id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 104, behavior: "smooth" });
    history.replaceState(null, "", `#${id}`);
  };

  const origin = window.location.origin;
  const url = article ? article.canonicalUrl || `${origin}/blog/${article.slug}` : undefined;
  // Share previews need an absolute URL; covers hosted on this site are stored as "/images/…".
  const rawImage = article ? article.ogImageUrl || article.coverImageUrl || undefined : undefined;
  const image = rawImage && rawImage.startsWith("/") ? `${origin}${rawImage}` : rawImage;
  const description = article ? article.seoDescription || article.excerpt : undefined;
  const title = article ? `${article.seoTitle || article.title} | Bhagya` : state === "missing" ? "Article not found | Bhagya" : "Blog | Bhagya";

  useSeo({
    title,
    description,
    canonical: url,
    image,
    type: article ? "article" : "website",
    jsonLd: article && {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: article.title,
      description,
      image: image ? [image] : undefined,
      datePublished: article.publishedAt ?? undefined,
      dateModified: article.updatedAt ?? article.publishedAt ?? undefined,
      author: { "@type": "Person", name: article.authorName },
      publisher: { "@type": "Organization", name: "Bhagya", logo: { "@type": "ImageObject", url: `${origin}/bhagya-logo.png` } },
      mainEntityOfPage: url,
      keywords: article.tags.join(", ") || undefined,
      articleSection: article.category?.name,
    },
  });

  return (
    <div className="relative z-10 min-h-screen pb-16 pt-[72px]">
      <style>{PROSE_CSS}</style>
      <div className="container mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <Link to="/blog" className="mb-6 inline-flex items-center gap-2 text-sm text-primary hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All articles
        </Link>

        {state === "loading" && <div role="status" aria-label="Loading article" className="h-96 animate-pulse rounded-2xl bg-[#FCEAE1]" />}

        {state === "missing" && (
          <div className="py-20 text-center">
            <h1 className="mb-3 font-display text-3xl text-primary">Article not found</h1>
            <p className="mb-6 text-muted-foreground">It may have been moved or is not published yet.</p>
            <Link to="/blog" className="rounded-full bg-[#54202e] px-6 py-3 text-sm font-semibold uppercase tracking-wider text-[#FCEAE1]">Browse articles</Link>
          </div>
        )}

        {state === "error" && <p role="alert" className="py-20 text-center text-muted-foreground">We could not load this article. Please try again.</p>}

        {state === "ready" && article && (
          <article>
            <header className="mb-8">
              {article.category && (
                <Link to={`/blog?category=${article.category.slug}`} className="mb-3 inline-block rounded-full bg-primary/10 px-3 py-1 text-xs text-primary">{article.category.name}</Link>
              )}
              <h1 className="mb-4 font-display text-3xl leading-tight text-foreground md:text-5xl">{article.title}</h1>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
                <span className="flex items-center gap-1"><User className="h-4 w-4" aria-hidden="true" />{article.authorName}</span>
                <span className="flex items-center gap-1"><Calendar className="h-4 w-4" aria-hidden="true" /><time dateTime={article.publishedAt ?? undefined}>{formatBlogDate(article.publishedAt)}</time></span>
                <span className="flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden="true" />{article.readTimeMinutes} min read</span>
              </div>
            </header>

            {article.coverImageUrl && (
              <img src={article.coverImageUrl} alt={article.coverImageAlt || article.title} className="mb-10 aspect-[16/9] max-h-[540px] w-full rounded-2xl bg-black object-cover" />
            )}

            <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-12">
              <div className="min-w-0">
                {toc.length > 1 && (
                  <details className="mb-8 rounded-2xl border border-[#54202e]/15 bg-white/50 p-4 lg:hidden">
                    <summary className="cursor-pointer text-sm font-semibold text-primary">In this article</summary>
                    <ol className="mt-3 space-y-2 text-sm">
                      {toc.map((t) => <li key={t.id}><a href={`#${t.id}`} onClick={(e) => jumpTo(e, t.id)} className="text-[#54202e] hover:underline">{t.text}</a></li>)}
                    </ol>
                  </details>
                )}
                <div className="blog-prose" dangerouslySetInnerHTML={{ __html: html }} />
              </div>

              <aside className="mt-10 hidden lg:mt-0 lg:block" aria-label="Article sidebar">
                <div className="sticky top-28 space-y-6">
                  {toc.length > 1 && (
                    <nav aria-label="In this article" className="rounded-2xl border border-[#54202e]/15 bg-white/60 p-5">
                      <h2 className="mb-3 font-display text-lg text-primary">In this article</h2>
                      <ol className="space-y-2 text-sm leading-snug">
                        {toc.map((t) => <li key={t.id}><a href={`#${t.id}`} onClick={(e) => jumpTo(e, t.id)} className="block text-[#54202e]/85 hover:text-[#54202e] hover:underline">{t.text}</a></li>)}
                      </ol>
                    </nav>
                  )}
                  {article.related.length > 0 && (
                    <div className="rounded-2xl border border-[#54202e]/15 bg-white/60 p-5">
                      <h2 className="mb-3 font-display text-lg text-primary">More to read</h2>
                      <ul className="space-y-3 text-sm leading-snug">
                        {article.related.slice(0, 3).map((p) => (
                          <li key={p.id}>
                            <Link to={`/blog/${p.slug}`} className="block text-[#54202e] hover:underline">{p.title}</Link>
                            <span className="text-xs text-muted-foreground">{formatBlogDate(p.publishedAt)} · {p.readTimeMinutes} min read</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </aside>
            </div>

            {article.tags.length > 0 && (
              <ul className="mt-10 flex flex-wrap gap-2" aria-label="Tags">
                {article.tags.map((t) => (
                  <li key={t}><Link to={`/blog?tag=${encodeURIComponent(t)}`} className="rounded-full border border-[#54202e]/30 px-3 py-1 text-sm text-[#54202e] hover:bg-[#FCEAE1]">#{t}</Link></li>
                ))}
              </ul>
            )}

            {article.related.length > 0 && (
              <section className="mt-16" aria-labelledby="related-h">
                <h2 id="related-h" className="mb-6 font-display text-2xl text-primary">Keep reading</h2>
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {article.related.slice(0, 3).map((p) => <BlogCardView key={p.id} post={p} />)}
                </div>
              </section>
            )}
          </article>
        )}
      </div>
    </div>
  );
};

export default BlogArticle;
