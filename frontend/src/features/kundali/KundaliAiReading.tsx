import { useTranslation } from "react-i18next";
import { Sparkles } from "lucide-react";
import { useInterpretBirthChart, type HumanReadableInterpretation } from "@/hooks/useInterpretation";
import { SimpleReading, hasReading, type StructuredReading } from "@/components/astrology/SimpleReading";
import type { KundaliResult } from "./types";
import { zodiacSigns } from "@/data/zodiacData";

// "AI Astrology": an AI-written reading of THIS calculated chart, shown in the same layout as every other result. The model is
// handed only what the server calculated (signs, houses, aspects); it is never asked to work out a position itself.

/** Engine sign id ("Aries") -> Rashi name ("Mesha"). The engine id is an internal code for the SIDEREAL sign, never a tropical sign. */
const RASHI_OF: Record<string, string> = Object.fromEntries(zodiacSigns.map((z) => [z.name, z.rashi.charAt(0).toUpperCase() + z.rashi.slice(1)]));
const rashiName = (sign: string | undefined) => (sign ? RASHI_OF[sign] ?? sign : undefined);

/**
 * The calculated facts sent to the model, named the Vedic way: Rashi names, Janma Rashi = the Moon's sidereal sign, Surya Rashi =
 * the Sun's sidereal sign, Lagna = the rising sign. Aspects come from the server's house data, never from drawing positions.
 */
export function chartFacts(k: KundaliResult) {
  const planets: Record<string, string> = {};
  for (const p of k.planets ?? []) planets[p.planet] = `${p.rashi.name}, house ${p.house}`;
  const houses: Record<string, string> = {};
  const aspects: string[] = [];
  for (const h of k.houses?.d1 ?? []) {
    houses[String(h.house)] = rashiName(h.sign) as string;
    for (const a of h.aspectedBy) aspects.push(`${a.planet} in house ${a.fromHouse} aspects house ${h.house} (its ${a.aspect}th-house aspect)`);
  }
  return {
    zodiac: "Vedic (sidereal, Lahiri ayanamsa), whole-sign houses",
    janmaRashi: k.moon.rashi?.name,
    suryaRashi: k.sun.rashi?.name,
    lagna: k.lagna?.rashi.name,
    ...(Object.keys(planets).length ? { planets } : {}),
    ...(Object.keys(houses).length ? { houses, aspects } : {}),
    timeKnown: k.timeKnown,
    // The server recalculates the chart from these, so the values above are not trusted.
    ...(k.birth ? { birth: { dateOfBirth: k.birth.dateOfBirth, timeOfBirth: k.birth.timeOfBirth, timeUnknown: !k.timeKnown, ayanamsa: k.method.ayanamsaMode, place: { name: k.birth.place.slice(0, 120), latitude: k.birth.latitude, longitude: k.birth.longitude, timezone: k.birth.timeZone } } } : {}),
  };
}

/** The reply shaped for SimpleReading. Fields an older or partial reply lacks are simply left out. */
export function toStructured(r: HumanReadableInterpretation): StructuredReading {
  const arr = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string") : []);
  const practical = arr(r.practicalGuidance);
  return {
    summary: typeof r.summary === "string" ? r.summary : undefined,
    meaning: typeof r.personality === "string" ? r.personality : undefined,
    positives: arr(r.strengths),
    challenges: arr(r.challenges),
    guidance: practical.length ? practical : typeof r.lifeAdvice === "string" && r.lifeAdvice ? [r.lifeAdvice] : [],
    advanced: Array.isArray(r.advanced) ? r.advanced.filter((a) => a && typeof a.term === "string") : [],
  };
}

export const KundaliAiReading = ({ k }: { k: KundaliResult }) => {
  const { t } = useTranslation();
  const { data, loading, error, interpret } = useInterpretBirthChart();
  const run = () => { interpret(chartFacts(k)).catch(() => {}); }; // the hook keeps the error for display
  const reading = data ? toStructured(data) : null;
  const extra = data
    ? ([["career", data.careerGuidance], ["relationships", data.compatibility]] as const).filter(([, v]) => typeof v === "string" && v.trim())
    : [];

  return (
    <section className="rounded-2xl border border-[#592209]/20 bg-[#FBF5EC] p-4 sm:p-5" data-testid="kundali-ai-reading" aria-label={t("aiReading.title")}>
      <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold text-[#592209] sm:text-xl"><Sparkles className="h-5 w-5" aria-hidden />{t("aiReading.title")}</h2>
      <p className="mb-3 text-sm text-[#6B4A37]">{t("aiReading.intro")}</p>

      {!data && (
        <button
          type="button"
          onClick={run}
          disabled={loading}
          aria-busy={loading}
          data-testid="ai-reading-start"
          className="rounded-full bg-[#592209] px-5 py-2.5 text-[15px] font-semibold text-[#F5E9D6] transition-colors hover:bg-[#803003] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9873A] disabled:opacity-60"
        >
          {loading ? t("aiReading.loading") : error ? t("aiReading.retry") : t("aiReading.start")}
        </button>
      )}
      {error && !data && <p role="alert" className="mt-2 text-sm text-[#8A2B0A]" data-testid="ai-reading-error">{error}</p>}

      {hasReading(reading) && (
        <SimpleReading reading={reading} testId="ai-reading">
          {extra.length > 0 && (
            <div className="grid gap-3 min-[560px]:grid-cols-2" data-testid="ai-reading-topics">
              {extra.map(([key, text]) => (
                <section key={key} className="rounded-xl border border-[#592209]/20 bg-[#FBF5EC] p-3.5">
                  <h4 className="m-0 mb-1.5 text-[15px] font-semibold text-[#592209]">{t(`aiReading.${key}`)}</h4>
                  <p className="m-0">{text}</p>
                </section>
              ))}
            </div>
          )}
        </SimpleReading>
      )}
    </section>
  );
};

export default KundaliAiReading;
