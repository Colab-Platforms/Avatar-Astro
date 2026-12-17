import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import Tx from "@/i18n/Tx";
import { ArrowRight } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { useFeatureFlags } from "@/lib/featureFlags";
import { FEATURES } from "@/data/featureCatalog";

/** First section under the hero — the Astrology Tools block on this page. */
const NEXT_SECTION_ID = "astrology-tools";

/**
 * Static editorial hero. The artwork is a decorative local image: on desktop it fills
 * the section with the cream copy side kept clear by a left-only gradient; on mobile
 * it becomes its own band above the copy so the subject is never covered by text.
 */
const Hero = () => {
  const { isPathDisabled } = useFeatureFlags();
  const reduceMotion = useReducedMotion();
  const artRef = useRef<HTMLDivElement>(null);

  // As the page scrolls, the artwork fades and drifts a little (never the text). One rAF per frame, passive listener.
  useEffect(() => {
    const el = artRef.current;
    if (!el || reduceMotion) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const h = el.offsetHeight || window.innerHeight;
      const p = Math.min(1, Math.max(0, window.scrollY / (h * 0.9)));
      el.style.opacity = String(1 - p * 0.75);
      el.style.transform = `translate3d(0, ${(p * 36).toFixed(1)}px, 0) scale(${(1 + p * 0.03).toFixed(3)})`;
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); if (frame) cancelAnimationFrame(frame); el.style.opacity = ""; el.style.transform = ""; };
  }, [reduceMotion]);

  const scrollToNext = (e: React.MouseEvent<HTMLElement>) => {
    const el = document.getElementById(NEXT_SECTION_ID);
    if (!el) return; // fall back to the href hash
    e.preventDefault();
    el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    el.focus({ preventScroll: true });
  };

  return (
    <section
      className="relative isolate flex w-full flex-col overflow-hidden bg-transparent lg:min-h-[min(700px,max(560px,calc(100svh-6rem)))]"
      aria-label="Introduction"
    >
      {/* ── Artwork ─────────────────────────────────────────────── */}
      {/* hero-wave: the artwork ends in a soft wave that flows into the page instead of a straight edge */}
      <div ref={artRef} className="hero-wave relative order-first h-[min(62vw,360px)] w-full shrink-0 overflow-hidden lg:absolute lg:inset-0 lg:-z-10 lg:h-auto">
        <div className="hero-art" aria-hidden="true">
          <div className="hero-art-inner">
            <img
              src="/images/hero/mybhagya-hero-base.webp"
              alt=""
              width={1672}
              height={941}
              decoding="async"
              {...{ fetchpriority: "high" }}
              className="block h-full w-full"
            />
            {/* the zodiac wheel only: its line-work cut from the artwork (the photo underneath has the static wheel smoothed away), turning slowly */}
            <div className="hero-wheel" />
          </div>
        </div>
        {/* desktop: cream wash on the copy side only */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden lg:block"
          style={{ background: "linear-gradient(90deg, #FCEAE1 0%, rgba(252, 234, 225,0.95) 34%, rgba(252, 234, 225,0.68) 52%, rgba(252, 234, 225,0) 72%)" }}
        />
        {/* mobile / tablet: fade the band into the page */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 lg:hidden"
          style={{ background: "linear-gradient(to bottom, rgba(252, 234, 225,0), #FCEAE1)" }}
        />
      </div>

      {/* ── Copy ────────────────────────────────────────────────── */}
      <div className="container relative mx-auto flex flex-1 flex-col justify-center px-4 pb-6 pt-6 md:px-6 md:pb-8 lg:pb-6 lg:pt-24 2xl:max-w-none 2xl:pl-[7vw]">
        {/* On very large screens the whole copy block is scaled up (from its left edge) so it keeps its proportion to the artwork */}
        <div className="origin-left min-[1800px]:scale-[1.2] min-[2200px]:scale-[1.45] min-[2800px]:scale-[1.8]">
        <div className="hl-rise max-w-[640px] lg:max-w-[min(60vw,860px)]">
          <h1 className="hl-serif t-hero mb-5 text-home-ink lg:mb-7 lg:whitespace-nowrap">
            <span className="block"><Tx k="home.hero.line1" /></span>
            <span className="block"><Tx k="home.hero.line2" /></span>
            <span className="block text-home-rose"><Tx k="home.hero.line3" /></span>
          </h1>

          <p className="mb-6 max-w-[34rem] font-home-sans t-lead text-home-muted lg:mb-7">
            <Tx k="home.hero.body" />
          </p>

          <div className="flex flex-col gap-3 sm:flex-row">
            <a href={`#${NEXT_SECTION_ID}`} onClick={scrollToNext} className="hl-btn group w-full sm:w-auto">
              <Tx k="home.hero.cta" />
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
            </a>
            {!isPathDisabled(FEATURES.guru.path) && (
              <Link to={FEATURES.guru.path} className="hl-btn-ghost w-full sm:w-auto">
                <Tx k="home.hero.tryGuru" values={{ name: FEATURES.guru.name }} def={`Try ${FEATURES.guru.name}`} />
              </Link>
            )}
          </div>

        </div>
        </div>
      </div>

    </section>
  );
};

export default Hero;
