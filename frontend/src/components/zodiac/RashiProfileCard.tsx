import type { CSSProperties, ReactNode } from "react";
import { Droplets, Flame, Mountain, Orbit, Wind } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useZodiacText, type ZodiacSign } from "@/data/zodiacData";
import { zodiacImages } from "@/data/zodiacImages";

const ELEMENT_ICON = { Fire: Flame, Earth: Mountain, Air: Wind, Water: Droplets } as const;
const chip = "inline-flex items-center gap-1.5 rounded-full border border-[#54202e]/25 bg-[#F5DCD0]/60 px-3 py-1 text-sm text-[#54202e]";

/**
 * The shared Rashi identity card used on the Daily Horoscope page (the selected Rashi) and at the top of every Rashi profile page:
 * the Rashi's line-art illustration, English name first, the Vedic name and Devanagari beneath it, element and classical lord, a short
 * description. Built from the site's own surface, border and brown values. It is as tall as its own content (never stretched to match
 * a neighbour). `action` is a button or link under the description; `children` (the Sun transit on profile pages) sits under a thin rule.
 */
export default function RashiProfileCard({ sign, as: Heading = "h2", action, children, testId = "profile-header", showEyebrow = false }: {
  sign: ZodiacSign; as?: "h1" | "h2"; action?: ReactNode; children?: ReactNode; testId?: string; showEyebrow?: boolean;
}) {
  const { t } = useTranslation();
  const z = useZodiacText();
  const Icon = ELEMENT_ICON[sign.element];
  return (
    <header data-testid={testId} className="rounded-xl border border-[#54202e]/20 bg-[#FFF8F3] p-4 shadow-[0_2px_8px_rgba(84, 32, 46,0.08)] sm:p-6">
      <div className="grid items-center gap-4 sm:grid-cols-[minmax(0,160px)_minmax(0,1fr)] sm:gap-6">
        <img src={zodiacImages[sign.name]} alt={t("zodiac.detail.imageAlt", { sign: z.sign(sign.name) })} className="mx-auto h-36 w-36 object-contain sm:h-40 sm:w-40" data-testid="zodiac-image" />
        <div className="min-w-0 text-center sm:text-left">
          {showEyebrow && <p className="mb-1 text-xs uppercase tracking-[0.22em] text-[#805B58]">{t("zodiac.detail.profileEyebrow")}</p>}
          <Heading className="font-display text-4xl font-bold leading-tight tracking-wider text-[#45232a] md:text-5xl">
            {z.sign(sign.name)} <span aria-hidden="true" className="text-[#54202e]" style={{ fontVariantEmoji: "text" } as CSSProperties}>{sign.symbol}</span>
          </Heading>
          <p className="mt-0.5 text-xl font-semibold text-[#54202e]" data-testid="rashi-secondary">{z.vedic(sign.name)}</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
            <span className={chip}><Icon className="h-4 w-4" aria-hidden /> {t("zodiac.page.elementBadge", { element: z.element(sign.element) })}</span>
            <span className={chip}><Orbit className="h-4 w-4" aria-hidden /> {t("zodiac.page.ruledBy")} {z.lord(sign.ruling)}</span>
          </div>
          <p className="mt-3 text-base leading-relaxed text-[#45232a]">{z.description(sign)}</p>
          {action && <div className="mt-4 flex justify-center sm:justify-start">{action}</div>}
        </div>
      </div>
      {children && <div className="mt-4 border-t border-[#54202e]/15 pt-3">{children}</div>}
    </header>
  );
}
