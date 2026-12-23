import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Droplets, Flame, Mountain, Orbit, Wind } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useZodiacText, zodiacSigns, type ZodiacSign } from "@/data/zodiacData";
import { zodiacImages } from "@/data/zodiacImages";

const ELEMENT_ICON = { Fire: Flame, Earth: Mountain, Air: Wind, Water: Droplets } as const;
// The Rashi line-art is pale grey-blue; this deepens it to the site's burgundy-brown so the icons read clearly.
const ICON_TINT: CSSProperties = { filter: "grayscale(1) sepia(1) hue-rotate(-18deg) saturate(2.4) brightness(0.55) contrast(1.35)" };
const CINZEL: CSSProperties = { fontFamily: "'Cinzel', Georgia, serif" };

/**
 * Presentation pieces for the Daily Horoscope landing page (/zodiac?rashi=...). They show the same data as the shared
 * RashiProfileCard / RashiPicker (which the Rashi profile pages still use) in the landing page's own editorial layout.
 */

/** The twelve Rashis as one slim rail: 4 across on phones, 6 on tablets, all 12 in a single row on desktop. Selecting is unchanged (onSelect). */
export function LandingRashiRail({ selected, onSelect }: { selected: string; onSelect: (s: ZodiacSign) => void }) {
  const { t } = useTranslation();
  const z = useZodiacText();
  const ref = useRef<HTMLUListElement>(null);
  // On phones the rail scrolls sideways: keep the selected Rashi in view (no effect when everything fits).
  useEffect(() => {
    const ul = ref.current;
    const el = ul?.querySelector<HTMLElement>("[data-selected=\"true\"]");
    if (!ul || !el || ul.scrollWidth <= ul.clientWidth + 1) return;
    ul.scrollTo({ left: el.offsetLeft - (ul.clientWidth - el.offsetWidth) / 2, behavior: "smooth" });
  }, [selected]);
  return (
    <ul
      role="list"
      aria-label={t("zodiac.landing.choose")}
      data-testid="rashi-picker"
      ref={ref}
      className="flex snap-x gap-1 overflow-x-auto rounded-2xl border border-[#B8924A]/40 bg-white/50 p-1.5 [scrollbar-width:thin] sm:grid sm:grid-cols-6 sm:overflow-visible lg:grid-cols-12"
    >
      {zodiacSigns.map((s) => {
        const on = s.name === selected;
        return (
          <li key={s.name} className="w-[78px] shrink-0 snap-center sm:w-auto">
            <button
              type="button"
              onClick={() => onSelect(s)}
              aria-pressed={on}
              aria-label={z.withVedic(s.name)}
              data-testid={`rashi-pick-${s.rashi}`}
              data-selected={on}
              className={`group relative flex min-h-[76px] w-full flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-2 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B96F58] motion-reduce:transition-none ${
                on ? "border-[#54202e] bg-[#F5DCD0] shadow-[inset_0_0_0_1px_#B8924A]" : "border-transparent hover:bg-[#FCEAE1]"
              }`}
            >
              <img src={zodiacImages[s.name]} alt="" aria-hidden="true" className="h-10 w-10 object-contain" style={ICON_TINT} />
              <span className="block max-w-full truncate text-[12.5px] font-bold leading-tight text-[#45232a]">{z.sign(s.name)}</span>
              <span className="block max-w-full truncate text-[11px] leading-tight text-[#6E4A47]">{z.vedic(s.name).split(" · ")[0].replace(/ Rashi$/, "")}</span>
              {on && <span aria-hidden="true" className="absolute inset-x-5 bottom-1 h-0.5 rounded-full bg-[#54202e]" />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The selected Rashi's identity: illustration in a fine gold ring, name and symbol, Vedic name, element and lord, one short description. */
export function LandingProfile({ sign, action }: { sign: ZodiacSign; action?: ReactNode }) {
  const { t } = useTranslation();
  const z = useZodiacText();
  const Icon = ELEMENT_ICON[sign.element];
  return (
    <header data-testid="profile-header" className="grid items-center gap-4 sm:grid-cols-[148px_minmax(0,1fr)] sm:gap-6">
      <div className="mx-auto grid h-[128px] w-[128px] place-items-center rounded-full bg-[#F5DCD0]/70 ring-1 ring-[#B8924A]/50 ring-offset-4 ring-offset-[#FFF8F3] sm:h-[148px] sm:w-[148px]">
        <img src={zodiacImages[sign.name]} alt={t("zodiac.detail.imageAlt", { sign: z.sign(sign.name) })} className="h-[96px] w-[96px] object-contain sm:h-[112px] sm:w-[112px]" data-testid="zodiac-image" />
      </div>
      <div className="min-w-0 text-center sm:text-left">
        <h2 className="text-[clamp(1.875rem,1.4rem+1.6vw,2.625rem)] font-semibold leading-tight text-[#45232a]" style={CINZEL}>
          {z.sign(sign.name)} <span aria-hidden="true" className="text-[#54202e]" style={{ fontVariantEmoji: "text" } as CSSProperties}>{sign.symbol}</span>
        </h2>
        <p className="mt-0.5 text-lg font-semibold text-[#54202e]" data-testid="rashi-secondary">{z.vedic(sign.name)}</p>
        <p className="mt-2 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-sm text-[#805B58] sm:justify-start">
          <span className="inline-flex items-center gap-1.5"><Icon className="h-4 w-4 text-[#B96F58]" aria-hidden /> {t("zodiac.page.elementBadge", { element: z.element(sign.element) })}</span>
          <span aria-hidden="true" className="hidden h-3.5 w-px bg-[#B8924A]/60 sm:block" />
          <span className="inline-flex items-center gap-1.5"><Orbit className="h-4 w-4 text-[#B96F58]" aria-hidden /> {t("zodiac.page.ruledBy")} {z.lord(sign.ruling)}</span>
        </p>
        <p className="mt-2.5 max-w-[60ch] text-[15.5px] leading-relaxed text-[#45232a] sm:mx-0">{z.description(sign)}</p>
        {action && <div className="mt-3 flex justify-center sm:justify-start">{action}</div>}
      </div>
    </header>
  );
}

/** A fine champagne-gold Rashi wheel for the hero: ring, 360-degree tick band and twelve equal divisions, each with its traditional Rashi symbol; the selected one is tinted. */
const SYMBOL_FONT = "'Segoe UI Symbol','Noto Sans Symbols','Noto Sans Symbols 2','Apple Symbols','DejaVu Sans',sans-serif";
export function LandingWheel({ selected, className = "" }: { selected: string; className?: string }) {
  const C = 200;
  const pt = (r: number, deg: number) => [C + r * Math.cos((deg * Math.PI) / 180), C + r * Math.sin((deg * Math.PI) / 180)] as const;
  const sector = (r1: number, r2: number, a1: number, a2: number) => {
    const [x1, y1] = pt(r2, a1), [x2, y2] = pt(r2, a2), [x3, y3] = pt(r1, a2), [x4, y4] = pt(r1, a1);
    return `M${x1} ${y1}A${r2} ${r2} 0 0 1 ${x2} ${y2}L${x3} ${y3}A${r1} ${r1} 0 0 0 ${x4} ${y4}Z`;
  };
  const gold = "#A67C2E";
  return (
    <svg viewBox="0 0 400 400" aria-hidden="true" focusable="false" className={className} data-testid="hero-wheel">
      <circle cx={C} cy={C} r="197" fill="#FFF8F3" stroke={gold} strokeWidth="2.6" />
      <circle cx={C} cy={C} r="190" fill="none" stroke={gold} strokeOpacity="0.9" strokeWidth="1.1" />
      <circle cx={C} cy={C} r="120" fill="none" stroke={gold} strokeWidth="2" />
      <circle cx={C} cy={C} r="113" fill="none" stroke={gold} strokeOpacity="0.8" strokeWidth="0.9" />
      {/* the selected Rashi's division */}
      {zodiacSigns.map((s, i) => s.name === selected && <path key={s.name} d={sector(121, 177, -105 + i * 30, -75 + i * 30)} fill="#F0C9B8" />)}
      {/* degree band: a tick every 5 degrees, longer every 30 */}
      {Array.from({ length: 72 }, (_, k) => {
        const major = k % 6 === 0;
        const [x1, y1] = pt(189, k * 5), [x2, y2] = pt(major ? 178 : 183, k * 5);
        return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke={gold} strokeOpacity={major ? 1 : 0.75} strokeWidth={major ? 1.6 : 0.9} />;
      })}
      <circle cx={C} cy={C} r="177" fill="none" stroke={gold} strokeOpacity="0.8" strokeWidth="1" />
      {/* twelve equal divisions with their symbols */}
      {zodiacSigns.map((s, i) => {
        const [x1, y1] = pt(120, -105 + i * 30), [x2, y2] = pt(177, -105 + i * 30);
        const [tx, ty] = pt(149, -90 + i * 30);
        const on = s.name === selected;
        return (
          <g key={s.name}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={gold} strokeWidth="1.8" />
            <text x={tx} y={ty} textAnchor="middle" dominantBaseline="central" fontSize="36" fontWeight={700} fill="#54202e" stroke="#54202e" strokeWidth={on ? 1.4 : 0.9} paintOrder="stroke" style={{ fontFamily: SYMBOL_FONT }}>{s.symbol}{"\uFE0E"}</text>
          </g>
        );
      })}
      {/* centre: a restrained burgundy detail */}
      <circle cx={C} cy={C} r="52" fill="none" stroke="#54202e" strokeOpacity="0.55" strokeWidth="1.2" />
      {Array.from({ length: 12 }, (_, k) => {
        const [x1, y1] = pt(26, k * 30), [x2, y2] = pt(44, k * 30);
        return <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#54202e" strokeOpacity="0.7" strokeWidth="1.2" />;
      })}
      <circle cx={C} cy={C} r="16" fill="#54202e" />
      <circle cx={C} cy={C} r="5" fill="#E9C46A" />
    </svg>
  );
}
