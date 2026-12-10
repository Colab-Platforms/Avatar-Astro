import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Calendar, Clock } from "lucide-react";
import { formatBlogDate, type BlogCard } from "@/lib/blogApi";

/** Cover picture; a tinted box with a star replaces it when there is none or it cannot load, so a card never has a hole. */
function Cover({ src, alt }: { src: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="flex aspect-[16/9] items-center justify-center bg-gradient-to-br from-[#F5E9D6] to-[#E9B887]" role="img" aria-label={alt || "Article"}>
        <span className="text-5xl text-[#592209]" aria-hidden="true">✦</span>
      </div>
    );
  }
  return (
    <div className="aspect-[16/9] overflow-hidden bg-[#F5E9D6]">
      <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
    </div>
  );
}

export default function BlogCardView({ post }: { post: BlogCard }) {
  return (
    <article className="glass-card-hover group flex flex-col overflow-hidden rounded-2xl">
      <Link to={`/blog/${post.slug}`} className="flex flex-1 flex-col focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#592209]" aria-label={post.title}>
        <Cover src={post.coverImageUrl} alt={post.coverImageAlt || post.title} />
        <div className="flex flex-1 flex-col p-6">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            {post.category && <span className="rounded-full bg-primary/10 px-2 py-1 text-xs text-primary">{post.category.name}</span>}
            <span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" aria-hidden="true" />{post.readTimeMinutes} min read</span>
          </div>
          <h2 className="mb-2 font-display text-lg text-foreground transition-colors group-hover:text-primary">{post.title}</h2>
          <p className="mb-4 line-clamp-3 text-sm text-muted-foreground">{post.excerpt}</p>
          <div className="mt-auto flex items-center justify-between">
            <span className="flex items-center gap-1 text-xs text-muted-foreground"><Calendar className="h-3 w-3" aria-hidden="true" />{formatBlogDate(post.publishedAt)}</span>
            <span className="flex items-center gap-1 text-sm text-primary transition-all group-hover:gap-2" aria-hidden="true">Read more <ArrowRight className="h-4 w-4" /></span>
          </div>
        </div>
      </Link>
    </article>
  );
}
