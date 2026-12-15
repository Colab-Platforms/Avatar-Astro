import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import type { MatchResult } from "./types";
import { AREA_ORDER, affectionProfile, buildReading, summaryText, type AffectionProfile } from "./compatReading";
import ReadingLayout, { PartnerCard } from "./ReadingLayout";

// Love Compatibility: the plain-language reading shown first. Everything is derived from the unchanged Ashtakoota / chart data in
// `res` by the documented rules in compatReading.ts. The traditional detail (Kootas, doshas, charts) lives in the expandable panel.

// All wording comes from the `compatReading` block of the locale files. The look is in ReadingLayout.tsx.

export const fallbackName = (name: string | undefined, n: 1 | 2) => (name && name.trim() ? name.trim() : String(i18n.t("compatReading.ui.partner", { n })));

export interface CompatibilityReadingProps {
  res: MatchResult;
  /** Names in the order the engine used (groom/first partner first). */
  names: [string, string];
  /** Show the people in the opposite order to the engine (so the user's own "Person 1" stays first). */
  swapped: boolean;
}

const CompatibilityReading = ({ res, names, swapped }: CompatibilityReadingProps) => {
  const { t } = useTranslation();
  const [na, nb] = [fallbackName(names[0], swapped ? 2 : 1), fallbackName(names[1], swapped ? 1 : 2)];
  const reading = buildReading(res, na, nb);
  const venus = (k: MatchResult["a"]) => k.planets?.find((p) => p.planet === "Venus")?.rashi.sign ?? null;
  const pa = affectionProfile(na, res.ashtakoota.moons.a.sign, venus(res.a));
  const pb = affectionProfile(nb, res.ashtakoota.moons.b.sign, venus(res.b));
  const profiles = (swapped ? [pb, pa] : [pa, pb]).filter((p): p is AffectionProfile => !!p);
  const [d1, d2] = swapped ? [nb, na] : [na, nb];
  const { moons, total } = res.ashtakoota;
  const first = { name: d1, moonSigns: [(swapped ? moons.b : moons.a).sign] };
  const second = { name: d2, moonSigns: [(swapped ? moons.a : moons.b).sign] };

  return (
    <ReadingLayout
      testId="compat-reading"
      names={[d1, d2]}
      people={[first, second]}
      min={total}
      max={total}
      summary={summaryText(reading, d1, d2)}
      affectionNote={t("compatReading.ui.affectionNote")}
      partners={profiles.map((p, i) => <PartnerCard key={p.name + i} n={(i + 1) as 1 | 2} name={p.name} profile={p} />)}
      elementNote={reading.elementNote}
      strengths={AREA_ORDER.map((id) => reading.strengths.find((x) => x.id === id)!)}
      challenges={reading.challenges}
      patience={reading.patience}
      guidance={reading.guidance}
    />
  );
};

export default CompatibilityReading;
