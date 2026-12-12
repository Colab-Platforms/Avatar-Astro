import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { ChevronLeft, ChevronRight, ArrowDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CELEBRITY_NAME_CHANGES, celebKey } from "../lib/celebrityData";
import { changeText } from "../lib/engineText";
import { describeChange, numbersFor } from "@/lib/nameSpelling";

const AUTO_PLAY_MS = 6000;

// Slide in 0.5s, out 0.22s (mode "wait"): about 0.7s per change, no overlap and no flicker.
const EASE = [0.22, 1, 0.36, 1] as const;
const variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir > 0 ? 48 : -48 }),
  center: { opacity: 1, x: 0, transition: { duration: 0.5, ease: EASE } },
  exit: (dir: number) => ({ opacity: 0, x: dir > 0 ? -36 : 36, transition: { duration: 0.22, ease: "easeIn" } }),
};

/** A few slow golden stars around the heading; never over the card or the form. */
const STARS: { top: string; left?: string; right?: string; size: number; delay: number }[] = [
  { top: "2px", right: "6%", size: 10, delay: 0 },
  { top: "38px", right: "1%", size: 7, delay: 1.8 },
  { top: "-6px", left: "52%", size: 6, delay: 3.1 },
];

const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Real-life celebrity examples. The names and photos are fixed, documented data; every number and every letter change
 * shown on a card is calculated here with the same numerology functions as the rest of the page.
 * Self-contained: no API call, so it always renders on first paint.
 */
/** inColumn: the carousel sits in a page column (form view), so on desktop it fills the column and its text aligns left with the card. */
export default function CelebrityCarousel({ inColumn = false }: { inColumn?: boolean }) {
  const { t } = useTranslation();
  const items = CELEBRITY_NAME_CHANGES;
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);

  const goTo = useCallback(
    (next: number, dir: number) => {
      setDirection(dir);
      setIndex(((next % items.length) + items.length) % items.length);
    },
    [items.length]
  );
  const next = useCallback(() => goTo(index + 1, 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1, -1), [goTo, index]);

  // Re-armed on every index change, so autoplay never collides with a manual click or swipe.
  useEffect(() => {
    if (paused || reducedMotion()) return;
    const t = setTimeout(() => {
      setDirection(1);
      setIndex((i) => (i + 1) % items.length);
    }, AUTO_PLAY_MS);
    return () => clearTimeout(t);
  }, [paused, items.length, index]);

  function handleDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x < -60) next();
    else if (info.offset.x > 60) prev();
  }

  const c = items[index];
  const profession = t(`namank.celeb.items.${celebKey(c.currentName)}.profession`, { defaultValue: c.profession });
  const description = t(`namank.celeb.items.${celebKey(c.currentName)}.description`, { defaultValue: c.description });
  const calc = useMemo(
    () => ({ before: numbersFor(c.previousSpelling), after: numbersFor(c.currentName), change: describeChange(c.previousSpelling, c.currentName) }),
    [c]
  );

  const arrowBtn =
    "absolute z-20 top-[38%] sm:top-1/2 sm:-translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-[#54202e]/25 bg-[#FFF8F3]/95 text-[#54202e] shadow-lg transition-[transform,background-color,box-shadow,border-color] duration-200 hover:scale-105 hover:border-[#B96F58] hover:bg-white hover:shadow-[0_8px_20px_-8px_rgba(84,32,46,0.5)] active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58]";

  return (
    <section data-testid="celebrity-section" aria-labelledby="celeb-h" className={`relative px-1 py-4 sm:px-2 sm:py-6 ${inColumn ? "lg:px-0 lg:py-0" : "lg:py-2"}`}>
      {STARS.map((st, i) => (
        <svg key={i} aria-hidden="true" viewBox="0 0 10 10" className="nd-star" style={{ top: st.top, left: st.left, right: st.right, width: st.size, height: st.size, animationDelay: `${st.delay}s` }}>
          <path d="M5 0C5.4 3.6 6.4 4.6 10 5C6.4 5.4 5.4 6.4 5 10C4.6 6.4 3.6 5.4 0 5C3.6 4.6 4.6 3.6 5 0Z" fill="currentColor" />
        </svg>
      ))}
      <h2 id="celeb-h" className={`t-h2 mb-2 text-center text-[#45232a] ${inColumn ? "lg:text-left" : ""}`}>
        {t("namank.celeb.heading")}
      </h2>
      <p className={`mx-auto mb-1 max-w-2xl text-center text-[15px] italic text-[#805B58] ${inColumn ? "lg:mx-0 lg:max-w-none lg:text-left" : ""}`}>
        {t("namank.celeb.sub1")}
      </p>
      <p className={`mx-auto mb-5 max-w-2xl text-center text-[14px] text-[#805B58] ${inColumn ? "lg:mx-0 lg:max-w-none lg:text-left" : ""}`}>
        {t("namank.celeb.sub2")}
      </p>

      <div className={`relative mx-auto max-w-[400px] sm:max-w-[720px] ${inColumn ? "lg:max-w-none" : ""}`} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={() => setPaused(false)} onTouchStart={() => setPaused(true)} onTouchEnd={() => setPaused(false)}>
        <button type="button" onClick={prev} aria-label={t("namank.celeb.prev")} className={`${arrowBtn} left-1 sm:-left-5`}>
          <ChevronLeft size={20} />
        </button>
        <button type="button" onClick={next} aria-label={t("namank.celeb.next")} className={`${arrowBtn} right-1 sm:-right-5`}>
          <ChevronRight size={20} />
        </button>

        {/* All cards share one grid cell. Invisible copies of every card's text keep the cell as tall as the tallest
            card, so changing celebrity never moves the dots or the content below. */}
        <div className="grid overflow-hidden rounded-3xl">
          {items.map((it) => {
            const k = celebKey(it.currentName);
            const ch = describeChange(it.previousSpelling, it.currentName);
            const nb = numbersFor(it.previousSpelling);
            const na = numbersFor(it.currentName);
            return (
              <div key={`ghost-${it.currentName}`} aria-hidden="true" className="invisible pointer-events-none [grid-area:1/1] border border-transparent sm:grid sm:grid-cols-[minmax(0,300px)_1fr]">
                <div className="aspect-[4/5] w-full sm:aspect-auto sm:h-full sm:min-h-[380px]" />
                <div className="flex flex-col justify-center p-4 sm:p-6">
                  {ch.summary && <p className="mb-3 text-[14px] font-semibold">{t("namank.celeb.spellingChange", { summary: changeText(ch.summary) })}</p>}
                  {nb && na && (
                    <div className="mb-3 grid grid-cols-2 gap-2 text-[14px]">
                      {["chaldeanNumber", "destinyNumber"].map((label) => (
                        <div key={label} className="rounded-xl border p-2">
                          <p className="text-[11px] font-bold uppercase tracking-wide">{t(`namank.celeb.${label}`)}</p>
                          <p className="mt-0.5 text-[16px] font-semibold">0 → 0</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-[14px] leading-relaxed">{t(`namank.celeb.items.${k}.description`, { defaultValue: it.description })}</p>
                </div>
              </div>
            );
          })}
          <AnimatePresence custom={direction} mode="wait" initial={false}>
            <motion.div
              key={c.currentName}
              data-testid="celebrity-card"
              custom={direction}
              variants={variants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={reducedMotion() ? { duration: 0 } : undefined}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.2}
              onDragEnd={handleDragEnd}
              className="cursor-grab overflow-hidden rounded-3xl [grid-area:1/1] border border-[#54202e]/20 bg-[#FFF8F3] shadow-xl active:cursor-grabbing sm:grid sm:grid-cols-[minmax(0,300px)_1fr]"
            >
              <div className="relative aspect-[4/5] w-full bg-[#45232a] sm:aspect-auto sm:h-full sm:min-h-[380px]">
                <img src={c.photo} alt={t("namank.celeb.photoAlt", { name: c.currentName, profession: profession })} loading="lazy" draggable={false} className="nd-zoom pointer-events-none h-full w-full select-none object-cover object-top sm:absolute sm:inset-0" />
                <span className="absolute left-4 top-4 rounded-full bg-black/45 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white backdrop-blur">{profession}</span>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/65 to-transparent px-5 pb-5 pt-20 text-center text-white">
                  <p data-testid="celebrity-before" style={{ animationDelay: "0.12s" }} className="nd-fade-up text-[16px] font-medium leading-tight text-white/85">{c.previousSpelling}</p>
                  <ArrowDown size={18} style={{ animationDelay: "0.2s" }} className="nd-fade-up mx-auto my-1.5 text-[#D9A38F]" aria-label={t("namank.celeb.changedTo")} role="img" />
                  <p data-testid="celebrity-after" className="nd-fade-up text-[26px] font-extrabold uppercase leading-tight tracking-wide sm:text-[28px]" style={{ fontFamily: "'DM Sans', system-ui, sans-serif", animationDelay: "0.28s" }}>
                    {c.currentName}
                  </p>
                </div>
              </div>

              <div className="flex flex-col justify-center p-4 text-[#45232a] sm:p-6">
                {calc.change.summary && (
                  <p data-testid="celebrity-change" style={{ animationDelay: "0.15s" }} className="nd-fade-up mb-3 text-center text-[14px] font-semibold text-[#54202e]">{t("namank.celeb.spellingChange", { summary: changeText(calc.change.summary) })}</p>
                )}
                {calc.before && calc.after && (
                  <dl data-testid="celebrity-numbers" className="mb-3 grid grid-cols-2 gap-2 text-center text-[14px]">
                    {([["chaldeanNumber", calc.before.chaldean, calc.after.chaldean], ["destinyNumber", calc.before.destiny, calc.after.destiny]] as const).map(([label, a, b], i) => (
                      <div key={label} style={{ animationDelay: `${0.22 + i * 0.08}s` }} className="nd-fade-up rounded-xl border border-[#54202e]/15 bg-white/70 p-2">
                        <dt className="text-[11px] font-bold uppercase tracking-wide text-[#805B58]">{t(`namank.celeb.${label}`)}</dt>
                        <dd className="mt-0.5 text-[16px] font-semibold">
                          {a} → <span className="nd-count" style={{ ["--from" as string]: a, ["--to" as string]: b } as React.CSSProperties}><span className="nd-count-text">{b}</span></span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                <p style={{ animationDelay: "0.36s" }} className="nd-fade-up text-center text-[14px] leading-relaxed text-[#805B58]">{description}</p>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-center" role="tablist" aria-label={t("namank.celeb.navLabel")}>
        {items.map((it, i) => (
          <button
            key={it.currentName}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={t("namank.celeb.goTo", { name: it.currentName })}
            onClick={() => goTo(i, i > index ? 1 : -1)}
            className="relative -mx-2.5 flex items-center justify-center rounded-full p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58]"
          >
            <span className={`block rounded-full transition-all duration-500 ease-out motion-reduce:transition-none ${i === index ? "h-3 w-8 bg-[#B96F58]" : "h-3 w-3 bg-[#54202e]/25 hover:bg-[#54202e]/40"}`} />
          </button>
        ))}
      </div>

      <p className={`mx-auto mt-2 max-w-2xl text-center text-[12.5px] italic leading-relaxed text-[#805B58] ${inColumn ? "lg:mx-0 lg:max-w-none" : ""}`}>
        {t("namank.celeb.footnote")}
      </p>
    </section>
  );
}
