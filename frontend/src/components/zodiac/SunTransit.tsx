import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useZodiacText, zodiacSigns, type ZodiacSign } from "@/data/zodiacData";
import { intlTag, time12 } from "@/features/muhurat/format";
import {
  SUN_INGRESS_MAX_YEAR, SUN_INGRESS_MIN_YEAR, currentIstYear, formatIstDate, istParts, useSunIngress, type SunIngress, type SunIngressState,
} from "@/lib/sunIngress";

/**
 * The Sun's transit through a sidereal Rashi (Surya Gochar), from the instants the server's engine calculates for one calendar
 * year (lib/sunIngress.ts). Nothing here holds a date: while loading it says so, and if the server cannot calculate the dates it
 * says that too, rather than showing a fixed range. This is the Sun's Rashi, not a person's Janma Rashi (the Moon's sign).
 */

const ingressOf = (s: SunIngressState, sign: ZodiacSign): SunIngress | undefined =>
  s.state === "ready" ? s.data.ingresses.find((i) => i.key === sign.rashi) : undefined;

/** "15 Jun – 16 Jul 2026"; across the new year both dates carry their year ("16 Dec 2026 – 14 Jan 2027"). */
export const formatRange = (i: SunIngress, language: string): string => {
  const crosses = istParts(i.entersIst).y !== istParts(i.leavesIst).y;
  return `${formatIstDate(i.entersIst, language, crosses)} – ${formatIstDate(i.leavesIst, language, true)}`;
};

/** For labels (aria-label, a selector line): the range for this year, or null while it is not known. */
export function useSunTransitRange(year: number = currentIstYear()): (sign: ZodiacSign) => string | null {
  const s = useSunIngress(year);
  useTranslation(); // re-render on a language change
  return (sign) => { const i = ingressOf(s, sign); return i ? formatRange(i, intlTag()) : null; };
}

/** Compact line for cards, the wheel and selectors: the date range of the current IST year. */
export function SunTransitDates({ sign, className }: { sign: ZodiacSign; className?: string }) {
  const { t } = useTranslation();
  const s = useSunIngress(currentIstYear());
  const i = ingressOf(s, sign);
  return (
    <span className={className} data-testid="sun-transit-dates" data-state={s.state}>
      {i ? formatRange(i, intlTag()) : s.state === "error" ? t("zodiac.sunIngress.unavailableShort") : "…"}
    </span>
  );
}

/** The full block on a Rashi profile: exact entry and exit moments in IST for a chosen year, with what they mean. */
export function SunTransitPanel({ sign }: { sign: ZodiacSign }) {
  const { t } = useTranslation();
  const z = useZodiacText();
  const thisYear = currentIstYear();
  const [year, setYear] = useState(thisYear);
  const s = useSunIngress(year);
  const i = ingressOf(s, sign);
  const next = zodiacSigns[(zodiacSigns.indexOf(sign) + 1) % 12];
  const years = Array.from({ length: 5 }, (_, k) => thisYear - 1 + k).filter((y) => y >= SUN_INGRESS_MIN_YEAR && y <= SUN_INGRESS_MAX_YEAR);
  const when = (ist: string) => ({ date: formatIstDate(ist, intlTag(), true), time: time12(istParts(ist).time) });

  return (
    <section aria-labelledby="sun-transit-h" data-testid="sun-transit-panel" className="text-left">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 id="sun-transit-h" className="font-display text-base font-semibold text-[#45232a]">
          {t("zodiac.sunIngress.heading", { rashi: z.withVedic(sign.name), year })}
        </h2>
        <label className="inline-flex items-center gap-2 text-sm text-[#805B58]">
          {t("zodiac.sunIngress.yearLabel")}
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} data-testid="sun-transit-year"
            className="min-h-[36px] rounded-md border border-[#54202e]/30 bg-[#FFF8F3] px-2 py-1 text-[#45232a]">
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
      </div>
      {s.state === "loading" && <p className="text-sm text-[#805B58]" role="status">{t("zodiac.sunIngress.loading")}</p>}
      {s.state === "error" && <p className="text-sm text-[#54202e]" role="alert" data-testid="sun-transit-unavailable">{t("zodiac.sunIngress.unavailable")}</p>}
      {i && (
        <ul className="grid gap-x-4 gap-y-1 text-sm text-[#45232a] sm:grid-cols-2" data-testid="sun-transit-times">
          <li data-testid="sun-transit-enters">{t("zodiac.sunIngress.enters", when(i.entersIst))}</li>
          <li data-testid="sun-transit-leaves">{t("zodiac.sunIngress.leaves", { next: z.sign(next.name), ...when(i.leavesIst) })}</li>
        </ul>
      )}
      <details className="mt-2 text-sm text-[#805B58]">
        <summary className="cursor-pointer font-medium text-[#54202e]">{t("zodiac.sunIngress.aboutDates")}</summary>
        <p className="mt-1">{t("zodiac.sunIngress.note", { year })}</p>
      </details>
    </section>
  );
}
