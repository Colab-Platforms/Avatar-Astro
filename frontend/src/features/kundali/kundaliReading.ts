import i18n from "@/i18n";
import type { AdvancedItem, StructuredReading } from "@/components/astrology/SimpleReading";
import type { KundaliResult } from "./types";
import { buildKundaliGuide, dashaTheme, houseTopic, planetName, rashiName, type Insight } from "./kundaliInsights";
import { signDignity } from "./grahaInfo";

// The Janma Kundali "in short": a plain summary, positives, challenges and guidance, with the technical details collapsed.
// It is assembled ONLY from buildKundaliGuide (the calculated chart plus fixed traditional meanings) and the server's house data,
// so it adds no placement and changes no interpretation. Insights already shown in full lower on the page (personality, key
// markers) are not repeated in the collapsed section.

const T = (key: string, values?: Record<string, string | number>): string => i18n.t(key, values) as string;
const line = (i: Insight) => T("kundali.summary.insightLine", { title: i.title, meaning: i.meaning });
const detail = (i: Insight): AdvancedItem => ({ term: i.title, plain: i.meaning, detail: i.fact });

export function buildKundaliReading(k: KundaliResult): StructuredReading | null {
  const g = buildKundaliGuide(k);
  const lagna = k.lagna?.rashi;
  const moon = k.moon.rashi;
  if (!lagna && !moon) return null;

  const summary = lagna && moon
    ? T("kundali.summary.both", { lagna: rashiName(lagna), moon: rashiName(moon) })
    : lagna
      ? T("kundali.summary.lagnaOnly", { lagna: rashiName(lagna) })
      : T("kundali.summary.moonOnly", { moon: rashiName(moon!) });

  const meaning = g.personality.map((p) => p.meaning).slice(0, 2).join(" ");

  // Positives and challenges are the chart's classical dignities (strong / weak sign) and nothing else; if there are none, say so
  // plainly rather than filling the space.
  const positives = g.strengths.map(line);
  const challenges = g.challenges.map(line);
  if (g.houses && !positives.length) positives.push(T("kundali.summary.noStrong"));
  if (g.houses && !challenges.length) challenges.push(T("kundali.summary.noWeak"));

  const guidance: string[] = [];
  const h1 = k.houses?.d1?.find((h) => h.house === 1);
  if (h1) guidance.push(T("kundali.summary.guideLord", { lord: planetName(h1.lord), house: h1.lordPlacement.house, topic: houseTopic(h1.lordPlacement.house) }));
  if (k.dasha) {
    const theme = dashaTheme(k.dasha.mahadasha.lord);
    if (theme) guidance.push(T("kundali.summary.guideDasha", { lord: planetName(k.dasha.mahadasha.lord), end: k.dasha.mahadasha.end, theme }));
  }
  for (const p of k.planets ?? []) {
    // A graha in its weak sign: point at the life area it governs, as something to give conscious attention to.
    if (g.houses && signDignity(p.planet, p.rashi.sign) === "debilitated") guidance.push(T("kundali.summary.guideWeak", { planet: planetName(p.planet), house: p.house, topic: houseTopic(p.house) }));
  }
  if (!g.houses) guidance.push(T("kundali.summary.guideNoTime"));

  const advanced = [...g.career, ...g.relationships, ...g.strengths, ...g.challenges].map(detail);
  if (k.houses?.d1) advanced.push({ term: T("kundali.summary.advD1Term"), plain: T("kundali.summary.advD1Plain"), detail: T("kundali.summary.advD1Detail") });

  return { summary, meaning, positives, challenges, guidance, advanced };
}
