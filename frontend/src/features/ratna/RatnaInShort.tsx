import { useRatnaText } from "./ratnaText";
import SimpleReading, { type StructuredReading } from "@/components/astrology/SimpleReading";
import type { RatnaResult } from "./types";

/**
 * "Your Ratna in short": the recommended gemstone in plain words, built only from the calculated result (the stone, its traditional
 * themes, the server's own cautions and wearing customs). The method and the planetary reasons are kept in the collapsed advanced
 * section. Nothing here changes which ratna was chosen.
 */
export function buildRatnaReading(
  r: RatnaResult,
  t: (k: string, o?: Record<string, unknown>) => string,
  /** Translates the backend's own sentences; English passes them through unchanged. */
  tr: (s: string) => string = (s) => s,
): StructuredReading {
  const stone = r.primary.stone;
  const analysis = r.recommendation?.analysis;
  const cautions = analysis?.primary.cautions ?? r.recommendation?.cautions ?? [];
  const w = r.wearing;

  const summary = t(r.dateBased ? "ratna.short.summaryWeekday" : "ratna.short.summary", { stone: tr(stone.name), planet: tr(r.primary.planet), weekday: r.dateBased ? tr(r.dateBased.weekday) : "" });
  const positives = stone.themes.slice(0, 3).map((x) => t("ratna.short.theme", { label: tr(x.label), note: tr(x.note) }));
  const challenges = cautions.length ? cautions.map(tr) : [t("ratna.short.noCaution")];
  const guidance: string[] = [];
  if (w) guidance.push(t("ratna.short.wear", { weekday: tr(w.weekday), metal: tr(w.metal), finger: tr(w.finger) }));
  if (w?.sunrise) guidance.push(t("ratna.short.sunrise", { time: tr(w.sunrise.local) }));
  guidance.push(t("ratna.short.consult"));

  const advanced = [
    { term: t("ratna.short.advMethod"), plain: tr(r.method.name), detail: tr(r.method.summary) },
    ...r.primary.factors.map((f) => ({ term: tr(f.label), detail: tr(f.value) })),
    ...(analysis?.primary.reasons ?? []).map((reason) => ({ term: t("ratna.short.advReason"), detail: tr(reason) })),
  ];
  return { summary, positives, challenges, guidance, advanced };
}

export const RatnaInShort = ({ result }: { result: RatnaResult }) => {
  const { t, r } = useRatnaText();
  return (
    <section className="ratna-card p-4 sm:p-5" data-testid="ratna-in-short" aria-label={t("ratna.short.title")}>
      <h2 className="mb-3 font-home-serif text-lg font-semibold text-[#54202e] sm:text-xl">{t("ratna.short.title")}</h2>
      <SimpleReading reading={buildRatnaReading(result, t as never, r)} testId="ratna-reading" />
    </section>
  );
};

export default RatnaInShort;
