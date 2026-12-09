import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import DOMPurify from "dompurify";
import { ArrowLeft, Calendar, Clock, User } from "lucide-react";
import BlogCardView from "@/components/BlogCardView";
import { blogApi, BlogApiError, formatBlogDate, type BlogArticle as Article } from "@/lib/blogApi";
import { useSeo } from "@/hooks/useSeo";

const PROSE_CSS = `
.blog-prose{color:#301607;font-size:1.0625rem;line-height:1.85;overflow-wrap:anywhere}
.blog-prose>*+*{margin-top:1.1em}
.blog-prose h2{font-size:1.65rem;line-height:1.3;font-weight:700;color:#592209;margin-top:1.9em}
.blog-prose h3{font-size:1.3rem;line-height:1.35;font-weight:700;color:#592209;margin-top:1.6em}
.blog-prose h4{font-size:1.1rem;font-weight:700;color:#592209;margin-top:1.4em}
.blog-prose ul{list-style:disc;padding-left:1.5em}
.blog-prose ol{list-style:decimal;padding-left:1.5em}
.blog-prose li+li{margin-top:.35em}
.blog-prose a{color:#8a3a0a;text-decoration:underline;text-underline-offset:3px}
.blog-prose blockquote{border-left:4px solid #C9873A;background:rgba(201,135,58,.1);padding:.7em 1.1em;border-radius:0 12px 12px 0;font-style:italic}
.blog-prose img{max-width:100%;height:auto;border-radius:14px;margin-inline:auto}
.blog-prose hr{border:0;border-top:1px solid rgba(89,34,9,.25);margin:2em 0}
.blog-prose code{background:rgba(89,34,9,.08);padding:.1em .35em;border-radius:6px;font-size:.92em}
.blog-prose pre{background:#2A0F04;color:#F5E9D6;padding:1em;border-radius:12px;overflow-x:auto}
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
  const html = useMemo(
    () => (article ? DOMPurify.sanitize(article.content, { USE_PROFILES: { html: true }, ADD_ATTR: ["target", "rel"], FORBID_TAGS: ["style", "form", "input", "iframe"] }) : ""),
    [article],
  );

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
    <div className="relative z-10 min-h-screen pb-16 pt-24">
      <style>{PROSE_CSS}</style>
      <div className="container mx-auto max-w-3xl px-4">
        <Link to="/blog" className="mb-6 inline-flex items-center gap-2 text-sm text-primary hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All articles
        </Link>

        {state === "loading" && <div role="status" aria-label="Loading article" className="h-96 animate-pulse rounded-2xl bg-[#F5E9D6]" />}

        {state === "missing" && (
          <div className="py-20 text-center">
            <h1 className="mb-3 font-display text-3xl text-primary">Article not found</h1>
            <p className="mb-6 text-muted-foreground">It may have been moved or is not published yet.</p>
            <Link to="/blog" className="rounded-full bg-[#592209] px-6 py-3 text-sm font-semibold uppercase tracking-wider text-[#F5E9D6]">Browse articles</Link>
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
              <img src={article.coverImageUrl} alt={article.coverImageAlt || article.title} className="mb-10 aspect-[16/9] w-full rounded-2xl object-cover" />
            )}

            <div className="blog-prose" dangerouslySetInnerHTML={{ __html: html }} />

            {article.tags.length > 0 && (
              <ul className="mt-10 flex flex-wrap gap-2" aria-label="Tags">
                {article.tags.map((t) => (
                  <li key={t}><Link to={`/blog?tag=${encodeURIComponent(t)}`} className="rounded-full border border-[#592209]/30 px-3 py-1 text-sm text-[#592209] hover:bg-[#F5E9D6]">#{t}</Link></li>
                ))}
              </ul>
            )}

            {article.related.length > 0 && (
              <section className="mt-16" aria-labelledby="related-h">
                <h2 id="related-h" className="mb-6 font-display text-2xl text-primary">Keep reading</h2>
                <div className="grid gap-6 sm:grid-cols-2">
                  {article.related.slice(0, 2).map((p) => <BlogCardView key={p.id} post={p} />)}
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
