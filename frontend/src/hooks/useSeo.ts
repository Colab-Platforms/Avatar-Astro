import { useEffect } from "react";

export interface SeoOptions {
  title: string;
  description?: string;
  /** Absolute URL of this page. */
  canonical?: string;
  /** Absolute URL of the share image. */
  image?: string;
  type?: "website" | "article";
  /** Structured data object, written as JSON-LD while the page is open. */
  jsonLd?: Record<string, unknown> | null;
}

/** Creates or updates one <meta>, and returns a function that puts the page back as it was. */
function setMeta(attr: "name" | "property", key: string, content: string): () => void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  const created = !el;
  const previous = el?.getAttribute("content") ?? null;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
  return () => {
    if (created) el!.remove();
    else if (previous !== null) el!.setAttribute("content", previous);
  };
}

/**
 * Sets the tab title, description, canonical link, Open Graph / Twitter tags and JSON-LD for the current page and
 * restores everything on unmount. Note: this runs in the browser, so crawlers that execute JavaScript (Google)
 * see it, but link-preview bots (WhatsApp, Facebook, X) read only the static tags in index.html.
 */
export function useSeo({ title, description, canonical, image, type = "website", jsonLd }: SeoOptions): void {
  const ld = jsonLd ? JSON.stringify(jsonLd) : "";
  useEffect(() => {
    const undo: Array<() => void> = [];
    const prevTitle = document.title;
    document.title = title;
    undo.push(() => { document.title = prevTitle; });

    if (description) undo.push(setMeta("name", "description", description));
    undo.push(setMeta("property", "og:title", title));
    undo.push(setMeta("property", "og:type", type));
    undo.push(setMeta("name", "twitter:title", title));
    if (description) {
      undo.push(setMeta("property", "og:description", description));
      undo.push(setMeta("name", "twitter:description", description));
    }
    if (canonical) {
      undo.push(setMeta("property", "og:url", canonical));
      let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      const created = !link;
      const prevHref = link?.getAttribute("href") ?? null;
      if (!link) {
        link = document.createElement("link");
        link.rel = "canonical";
        document.head.appendChild(link);
      }
      link.href = canonical;
      undo.push(() => { if (created) link!.remove(); else if (prevHref !== null) link!.setAttribute("href", prevHref); });
    }
    if (image) {
      undo.push(setMeta("property", "og:image", image));
      undo.push(setMeta("name", "twitter:image", image));
    }
    if (ld) {
      const script = document.createElement("script");
      script.type = "application/ld+json";
      script.id = "seo-jsonld";
      script.text = ld;
      document.head.appendChild(script);
      undo.push(() => script.remove());
    }
    return () => undo.reverse().forEach((fn) => fn());
  }, [title, description, canonical, image, type, ld]);
}
