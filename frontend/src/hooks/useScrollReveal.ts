import { useEffect, type RefObject } from "react";

/**
 * Fades elements up once as they enter the viewport (classes .rv-pre / .is-in in index.css).
 * Elements are only hidden when an IntersectionObserver is there to reveal them again, and nothing is
 * hidden at all under prefers-reduced-motion. `deps` re-scans when the content inside changes.
 */
export function useScrollReveal(rootRef: RefObject<HTMLElement>, selector: string, deps: unknown[] = []) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>(selector)).filter((el) => !el.classList.contains("is-in"));
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }),
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 },
    );
    els.forEach((el, i) => {
      el.classList.add("rv-pre");
      el.style.transitionDelay = `${Math.min(i % 3, 2) * 70}ms`; // small stagger for cards in the same row
      io.observe(el);
    });
    return () => {
      io.disconnect();
      els.forEach((el) => el.classList.add("is-in")); // never leave anything hidden on unmount or re-scan
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
