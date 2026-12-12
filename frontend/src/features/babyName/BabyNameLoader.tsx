import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import BabyNameEmblem from "./BabyNameEmblem";

const SHOW_AFTER_MS = 150; // a quick answer never flashes the loader
const FADE_MS = 400;
/** Animated illustration (sleeping baby on a carved golden crescent among clouds). Its own motion is kept as it is. */
export const LOADER_ART = "/images/baby-name/baby-moon-loader.gif";

/** Warm the browser cache so the illustration is ready the moment the loader appears. */
export function preloadBabyNameLoader() {
  if (typeof Image !== "undefined") new Image().src = LOADER_ART;
}

/**
 * The animated illustration with its edges faded softly into the cream page. Reduced motion shows the still SVG emblem
 * instead (a GIF cannot be paused). Fills its parent; give the parent the size and the aspect-[437/388] ratio.
 */
export function BabyMoonArt() {
  return (
    <>
      <img
        src={LOADER_ART}
        alt=""
        width={437}
        height={388}
        decoding="async"
        draggable={false}
        className="bnl-art relative h-full w-full select-none object-contain motion-reduce:hidden [mask-image:radial-gradient(ellipse_closest-side_at_center,#000_72%,transparent_100%)] [-webkit-mask-image:radial-gradient(ellipse_closest-side_at_center,#000_72%,transparent_100%)]"
      />
      <BabyNameEmblem label="" className="absolute inset-0 m-auto hidden h-full w-auto motion-reduce:block" />
      <style>{CSS}</style>
    </>
  );
}

const CSS = `
.bnl-orbit { animation: bnl-spin 16s linear infinite; transform-origin: 50% 50%; }
.bnl-ring { animation: bnl-spin 120s linear infinite reverse; transform-origin: 50% 50%; }
@keyframes bnl-spin { to { transform: rotate(360deg); } }
.bnl-art { animation: bnl-in .7s ease-out both; }
@keyframes bnl-in { from { opacity: 0; transform: scale(.985); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .bnl-orbit, .bnl-ring, .bnl-art { animation: none !important; } }
`;

/**
 * Full-screen loader for a Baby Name calculation: the animated illustration centred on the cream background, a thin
 * orbit with one travelling gold light around it (a separate layer, never drawn over the artwork), and a caption.
 * Fades in once `active` has been true briefly; fades out and is removed from the page as soon as it is false.
 * Reduced motion: the still SVG emblem is shown instead of the animated picture, and nothing moves.
 */
export default function BabyNameLoader({ active }: { active: boolean }) {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (active) {
      const timer = setTimeout(() => {
        setMounted(true);
        requestAnimationFrame(() => setShown(true));
      }, SHOW_AFTER_MS);
      return () => clearTimeout(timer);
    }
    setShown(false);
    const timer = setTimeout(() => setMounted(false), FADE_MS);
    return () => clearTimeout(timer);
  }, [active]);

  if (!mounted) return null;
  const label = t("babyName.loader.emblemAlt", { defaultValue: "Baby Name Jyotish: a sleeping baby on a golden crescent moon among the stars" });
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="baby-loader"
      className={`fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#FCEAE1] px-6 transition-opacity duration-[400ms] ease-out motion-reduce:transition-none ${
        shown ? "opacity-100" : "opacity-0"
      }`}
    >
      <style>{CSS}</style>
      <div className="relative aspect-[437/388] w-[min(84vw,440px)]" role="img" aria-label={label}>
        {/* Thin orbital ring and one travelling gold light, around (not over) the illustration. */}
        <svg aria-hidden="true" viewBox="0 0 440 390" className="pointer-events-none absolute -inset-[7%] h-[114%] w-[114%] motion-reduce:hidden" fill="none">
          <defs>
            <radialGradient id="bnl-glow">
              <stop offset="0" stopColor="#FFF3CC" />
              <stop offset="0.45" stopColor="#E5C477" stopOpacity="0.85" />
              <stop offset="1" stopColor="#E5C477" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g className="bnl-ring">
            <ellipse cx="220" cy="195" rx="212" ry="186" stroke="#C69A4A" strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="1.5 7" strokeLinecap="round" />
          </g>
          <g className="bnl-orbit">
            <circle cx="220" cy="9" r="7" fill="url(#bnl-glow)" />
            <circle cx="220" cy="9" r="2" fill="#FFF1C9" stroke="#C69A4A" strokeWidth="0.5" />
          </g>
        </svg>
        <BabyMoonArt />
      </div>
      <p className="mt-4 text-center font-home-serif text-[17px] tracking-[0.04em] text-[#54202E] sm:text-[19px]">
        {t("babyName.loader.caption", { defaultValue: "Calculating Your Baby's Nakshatra..." })}
      </p>
    </div>
  );
}
