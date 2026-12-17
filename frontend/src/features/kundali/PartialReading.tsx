import { useTranslation } from "react-i18next";
import { D1Chart } from "./BirthChartDiagram";
import { tb, tbName } from "./backendText";
import { useGlossary } from "@/i18n/glossary";
import type { PartialMatchResult, PartialPerson } from "./types";
import { affectionProfile, buildPartialReading, venusStyle } from "./compatReading";
import { fallbackName } from "./CompatibilityReading";
import ReadingLayout, { PartnerCard, VEDIC_BOX, VedicSummary } from "./ReadingLayout";

// Shown when a birth time or birthplace is missing. It states a score RANGE and only the things that are the same at every
// possible birth moment; anything that could differ is named as unknown rather than filled in.
// Wording comes from the locale files; the dosha names and backend notes use their existing translations.


export interface PartialReadingProps {
  res: PartialMatchResult;
  names: [string, string];
  swapped: boolean;
  onAddDetails: () => void;
}

const PartialReading = ({ res, names, swapped, onAddDetails }: PartialReadingProps) => {
  const { t } = useTranslation();
  const { g } = useGlossary();
  const [na, nb] = [fallbackName(names[0], swapped ? 2 : 1), fallbackName(names[1], swapped ? 1 : 2)];
  const r = buildPartialReading(res, na, nb);
  const [d1, d2] = swapped ? [nb, na] : [na, nb];
  const people: [string, PartialPerson][] = swapped ? [[nb, res.b], [na, res.a]] : [[na, res.a], [nb, res.b]];
  const span = (low: number, high: number) => (low === high ? `${low}` : t("compatReading.partial.range", { low, high }));
  // Built from what was entered, in the engine's order. The wording matches the engine's own `limitations` sentences.
  const limitations = [
    ...([[na, res.a], [nb, res.b]] as [string, PartialPerson][])
      .filter(([, p]) => !p.timeGiven || !p.placeGiven)
      .map(([name, p]) => t(`compatReading.limit.${!p.timeGiven && !p.placeGiven ? "both" : p.timeGiven ? "place" : "time"}`, { name })),
    t("compatReading.limit.covers"),
    t("compatReading.limit.chartNeeds"),
  ];
  const score = r.min === r.max ? `${r.min}` : `${r.min}–${r.max}`;

  return (
    <ReadingLayout
      testId="partial-reading"
      names={[d1, d2]}
      people={[{ name: d1, moonSigns: people[0][1].moonSigns }, { name: d2, moonSigns: people[1][1].moonSigns }]}
      min={r.min}
      max={r.max}
      summary={r.summary}
      notice={
        <div className="mt-4 flex flex-col items-start gap-3 rounded-2xl bg-[#FFF5E4] p-4 ring-1 ring-[#C79A4B]/45 sm:flex-row sm:items-center sm:justify-between" data-testid="partial-notice">
          <p className="min-w-0 text-sm leading-relaxed text-[#4B1747]">{t("compatReading.partial.notice")}</p>
          <button type="button" onClick={onAddDetails} className="max-w-full shrink-0 rounded-full bg-[#4B1747] px-5 py-2.5 text-sm font-semibold text-[#FFF4F8]">{t("gunaMilan.addDetails")}</button>
        </div>
      }
      affectionNote={t("compatReading.ui.affectionNotePartial")}
      partners={people.map(([name, p], i) => (
        <PartnerCard
          key={name + i}
          n={(i + 1) as 1 | 2}
          name={name}
          profile={p.moonSigns.length === 1 ? affectionProfile(name, p.moonSigns[0], p.venusSign) : null}
          missing={{ moonSigns: p.moonSigns, venusSign: p.venusSign, venusText: venusStyle(p.venusSign), partial: true }}
        />
      ))}
      elementNote={r.elementNote}
      strengths={r.strengths}
      challenges={r.challenges}
      patience={r.patience}
      guidance={r.guidance}
    >
      <details className={VEDIC_BOX} data-testid="vedic-details">
        <VedicSummary title={t("compatReading.vedic.title")} desc={t("compatReading.vedic.descPartial")} />
        <div className="mt-5 space-y-5 rounded-2xl bg-[#FFFBF8] p-4 text-[#45232a] sm:p-5">
          <div>
            <h3 className="mb-2 text-lg font-semibold text-[#54202e]">{t("compatReading.vedic.kootaHeading")}</h3>
            <table className="w-full text-left text-base" data-testid="guna-table">
              <tbody>
                {res.kootas.map((k) => (
                  <tr key={k.koota} className="border-t border-[#54202e]/15">
                    <th scope="row" className="py-1.5 pr-3 font-semibold">{tbName(t, k.koota)}</th>
                    <td className="py-1.5 text-right">{span(k.low, k.high)} / {k.max}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h3 className="mb-2 text-lg font-semibold text-[#54202e]">{t("compatReading.vedic.doshas")}</h3>
            <ul className="space-y-1 text-base">
              {res.doshas.map((d) => <li key={d.name}><strong>{tbName(t, d.name)}:</strong> {t(`compatReading.vedic.${d.status}`)}</li>)}
              <li><strong>{t("compatReading.vedic.mangal")}:</strong> {res.mangalVerdict ? tb(t, g, res.mangalVerdict) : t("compatReading.vedic.mangalNeeds")}</li>
              {!res.mangalVerdict && people.map(([name, p]) => p.mangal && <li key={name}>{name}: {tb(t, g, p.mangal.note)}</li>)}
            </ul>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {people.map(([name, p], i) => (
              <div key={name + i}>
                <p className="mb-1 text-center font-semibold">{name}</p>
                {p.chart ? <D1Chart k={p.chart} /> : <p className="text-center text-sm text-[#805B58]">{t("compatReading.partial.noChart")}</p>}
              </div>
            ))}
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-[#805B58]" data-testid="partial-limitations">
            {limitations.map((x, i) => <li key={i}>{x}</li>)}
          </ul>
        </div>
      </details>
    </ReadingLayout>
  );
};

export default PartialReading;
