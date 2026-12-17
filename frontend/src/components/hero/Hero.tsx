import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Tx from "@/i18n/Tx";
import { ArrowRight, Sparkles } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { useFeatureFlags } from "@/lib/featureFlags";
import { FEATURES } from "@/data/featureCatalog";
import HeroScene from "@/components/hero/HeroScene";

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

  // The moving parts of the scene pause while the hero is off screen.
  const sectionRef = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const scrollToNext = (e: React.MouseEvent<HTMLElement>) => {
    const el = document.getElementById(NEXT_SECTION_ID);
    if (!el) return; // fall back to the href hash
    e.preventDefault();
    el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    el.focus({ preventScroll: true });
  };

  return (
    <section
      ref={sectionRef}
      className={`relative isolate -mt-8 flex w-full flex-col overflow-hidden bg-transparent lg:min-h-[max(640px,100svh)] ${visible ? "" : "hs-paused"}`}
      aria-label="Introduction"
    >
      {/* ── Artwork ─────────────────────────────────────────────── */}
      {/* hero-wave (mobile only): the band ends in a soft wave that flows into the page */}
      <div className="hero-wave hs-box relative order-first h-[min(112vw,560px)] w-full shrink-0 overflow-hidden lg:absolute lg:inset-0 lg:-z-10 lg:h-auto">
        <HeroScene still={!!reduceMotion} />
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
      <div className="container relative mx-auto flex flex-1 flex-col justify-center px-4 pb-14 pt-4 md:px-6 lg:pb-24 lg:pt-28">
        <div className="hl-rise max-w-[640px] lg:max-w-[min(56vw,820px)]">
          <div className="hero-om" aria-hidden="true"><span>ॐ</span></div>
          <h1 className="hero-display mb-5 text-[clamp(2rem,1.3rem+2.9vw,3.5rem)] lg:mb-7 lg:whitespace-nowrap">
            <span className="block"><Tx k="home.hero.line1" /></span>
            <span className="block"><Tx k="home.hero.line2" /></span>
            <em className="block"><Tx k="home.hero.line3" /></em>
          </h1>

          <p className="hero-lead mb-7 max-w-[34rem] font-home-sans text-[1.02rem] leading-relaxed lg:mb-8 lg:text-[1.08rem]">
            <Tx k="home.hero.body" />
          </p>

          <div className="flex flex-col gap-3 sm:flex-row">
            <a href={`#${NEXT_SECTION_ID}`} onClick={scrollToNext} className="hero-cta group w-full sm:w-auto">
              <Sparkles className="hero-cta-icon h-4 w-4" aria-hidden="true" />
              <Tx k="home.hero.cta" />
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
            </a>
            {!isPathDisabled(FEATURES.guru.path) && (
              <Link to={FEATURES.guru.path} className="hero-cta-ghost w-full sm:w-auto">
                <Tx k="home.hero.tryGuru" values={{ name: FEATURES.guru.name }} def={`Try ${FEATURES.guru.name}`} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
