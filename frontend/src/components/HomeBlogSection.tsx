import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Tx from "@/i18n/Tx";
import { ArrowRight } from "lucide-react";
import { blogApi, formatBlogDate, type BlogCard } from "@/lib/blogApi";

/** Latest published articles from the Blog API (drafts and future-scheduled posts are never returned by the server). */

function Cover({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#FCEAE1] to-[#E9B887]" role="img" aria-label={alt}>
        
      </div>
    );
  }
  return (
    <img src={src} alt={alt} width={800} height={450} loading="lazy" decoding="async" onError={() => setFailed(true)} className="h-full w-full object-cover" />
  );
}

// A very soft peach tint (the site's blush), light enough to read as a quiet detail on the ivory card.
const CARD_WAVE = "rgba(245, 220, 208, 0.42)";

const HomeBlogSection = () => {
  const [posts, setPosts] = useState<BlogCard[] | null>(null); // null = loading

  useEffect(() => {
    const controller = new AbortController();
    blogApi
      .list({ limit: 4 }, controller.signal)
      .then((r) => setPosts(r.items))
      .catch(() => {
        if (!controller.signal.aborted) setPosts([]);
      });
    return () => controller.abort();
  }, []);

  // Nothing published (or the API is down): show no section rather than empty or broken cards.
  if (posts && posts.length === 0) return null;

  return (
    <section className="relative z-20 w-full py-3 md:py-4 lg:py-[22px]" aria-labelledby="home-blog-h">
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="mb-5 flex flex-col gap-4 text-center md:mb-6 sm:flex-row sm:items-end sm:justify-between sm:text-left">
          <div>
            <p className="mb-2 font-home-sans text-xs font-semibold uppercase tracking-[0.25em] text-home-gerua">
              <Tx k="home.blog.eyebrow" />
            </p>
            <h2
              id="home-blog-h"
              className="hl-serif t-h2 normal-case text-home-ink"
            >
              <Tx k="home.blog.lead" /> <span className="text-home-rose"><Tx k="home.blog.accent" /></span>
            </h2>
          </div>
          <Link to="/blog" className="hl-btn group h-11 shrink-0 self-center px-6 text-sm sm:self-auto">
            <Tx k="home.blog.viewAll" />
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {posts === null
            ? [0, 1, 2, 3].map((i) => (
                <div key={i} className="hl-card flex flex-col overflow-hidden" aria-hidden="true" data-testid="home-blog-skeleton">
                  <div className="aspect-video w-full animate-pulse bg-home-parchment" />
                  <div className="space-y-3 p-5">
                    <div className="h-3 w-1/3 animate-pulse rounded bg-home-parchment" />
                    <div className="h-5 w-4/5 animate-pulse rounded bg-home-parchment" />
                    <div className="h-12 w-full animate-pulse rounded bg-home-parchment" />
                  </div>
                </div>
              ))
            : posts.map((post) => (
                <Link key={post.id} to={`/blog/${post.slug}`} className="hl-card group relative flex flex-col overflow-hidden">
                  {/* One soft wave along the foot of every card: the same shape and height on all four, clipped by the card's rounded corners and kept behind the text. */}
                  <svg aria-hidden="true" data-testid="blog-card-wave" viewBox="0 0 400 44" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 w-full sm:h-11">
                    <path d="M0 26C60 12 120 10 190 24C260 38 330 40 400 20V44H0Z" fill={CARD_WAVE} />
                  </svg>
                  <div className="hl-img-zoom aspect-video w-full overflow-hidden bg-home-parchment">
                    <Cover src={post.coverImageUrl} alt={post.coverImageAlt || post.title} />
                  </div>
                  <article className="relative z-10 flex flex-1 flex-col p-5">
                    {post.category && (
                      <span className="font-home-sans text-xs font-semibold uppercase tracking-wider text-home-gerua">{post.category.name}</span>
                    )}
                    <h3 className="hl-serif mb-2 mt-2 text-[1.05rem] font-semibold normal-case leading-snug text-home-ink transition-colors group-hover:text-home-gerua">
                      {post.title}
                    </h3>
                    <p className="mb-4 line-clamp-3 font-home-sans text-sm leading-relaxed text-home-muted">{post.excerpt}</p>
                    <div className="mt-auto flex items-center gap-2 font-home-sans text-xs text-home-muted">
                      {post.publishedAt && <time dateTime={post.publishedAt}>{formatBlogDate(post.publishedAt)}</time>}
                      <span aria-hidden="true">·</span>
                      <span>{post.readTimeMinutes} min read</span>
                    </div>
                  </article>
                </Link>
              ))}
        </div>
      </div>
    </section>
  );
};

export default HomeBlogSection;
