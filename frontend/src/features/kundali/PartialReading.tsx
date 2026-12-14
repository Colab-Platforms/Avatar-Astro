import { rashiWithVedic } from "@/lib/rashiNames";
import { useTranslation } from "react-i18next";
import { D1Chart } from "./BirthChartDiagram";
import { tb, tbName } from "./backendText";
import { useGlossary } from "@/i18n/glossary";
import type { PartialMatchResult, PartialPerson } from "./types";
import { affectionProfile, buildPartialReading, venusStyle } from "./compatReading";
import { BROWN, Bond, Card, Dots, GOLD, INK, List, Ornament, Overline, ProfileCard, SOFT, fallbackName } from "./CompatibilityReading";

// Shown when a birth time or birthplace is missing. It states a score RANGE and only the things that are the same at every
// possible birth moment; anything that could differ is named as unknown rather than filled in.
// Wording comes from the locale files; the dosha names and backend notes use their existing translations.


const PartialProfile = ({ name, p, n }: { name: string; p: PartialPerson; n: 1 | 2 }) => {
  const { t } = useTranslation();
  const full = p.moonSigns.length === 1 ? affectionProfile(name, p.moonSigns[0], p.venusSign) : null;
  if (full) return <ProfileCard p={full} n={n} />;
  const shows = venusStyle(p.venusSign);
  return (
    <article className="min-w-0 rounded-2xl bg-[#FCEAE1]/60 p-5 ring-1 ring-[#54202e]/10" data-testid={`cr-profile-${n}`}>
      <h3 className="text-xl font-semibold" style={{ color: BROWN }}>{name}</h3>
      <p className="mt-2 text-base leading-relaxed" style={{ color: INK }}>
        {t("compatReading.partial.moonUnknown", { name, signs: p.moonSigns.map((s) => rashiWithVedic(s)).reduce((a, b) => t("compatReading.partial.or", { a, b })) })}
      </p>
      {shows && (
        <p className="mt-3 text-base leading-relaxed" style={{ color: INK }}>
          <span className="block text-sm font-semibold" style={{ color: BROWN }}>{t("compatReading.ui.showsAffectionVenus", { sign: rashiWithVedic(p.venusSign!) })}</span>
          {t("compatReading.ui.sentence", { text: shows.charAt(0).toUpperCase() + shows.slice(1) })}
        </p>
      )}
    </article>
  );
};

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
    <div className="space-y-6" data-testid="partial-reading">
      <Card testId="cr-overview" className="text-center">
        <Overline>{t("compatReading.ui.overline")}</Overline>
        <h2 className="mt-2 text-2xl font-semibold sm:text-3xl" style={{ color: INK }}>{d1} <span style={{ color: GOLD }}>&amp;</span> {d2}</h2>
        <div className="my-4"><Ornament /></div>
        <Bond total={score} first={d1} second={d2} />
        <p className="mx-auto mt-4 max-w-[640px] text-lg leading-relaxed" style={{ color: INK }} data-testid="cr-summary">{r.summary}</p>
        <div className="mx-auto mt-4 max-w-[620px] rounded-2xl bg-[#FFF4EC] p-4 ring-1 ring-[#B96F58]/50" data-testid="partial-notice">
          <p className="text-sm leading-relaxed" style={{ color: BROWN }}>
            {t("compatReading.partial.notice")}
          </p>
          <button type="button" onClick={onAddDetails} className="mt-3 rounded-full bg-[#54202e] px-5 py-2 text-sm font-semibold text-[#FCEAE1]">{t("gunaMilan.addDetails")}</button>
        </div>
      </Card>

      <Card testId="cr-affection">
        <Overline>{t("compatReading.ui.affectionOverline")}</Overline>
        <h2 className="mt-1 text-2xl font-semibold" style={{ color: INK }}>{t("compatReading.ui.affectionTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: SOFT }}>
          {t("compatReading.ui.affectionNotePartial")}
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {people.map(([name, p], i) => <PartialProfile key={name + i} name={name} p={p} n={(i + 1) as 1 | 2} />)}
        </div>
        {r.elementNote && <p className="mt-4 text-base leading-relaxed" style={{ color: INK }}>{r.elementNote}</p>}
      </Card>

      <Card testId="cr-strengths">
        <Overline>{t("compatReading.ui.connectOverline")}</Overline>
        <h2 className="mt-1 text-2xl font-semibold" style={{ color: INK }}>{t("compatReading.ui.strengthsTitle")}</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-5 md:grid-cols-2">
          {r.strengths.map((s) => (
            <li key={s.id} className="min-w-0" data-testid={`cr-area-${s.id}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h3 className="min-w-0 text-lg font-semibold" style={{ color: BROWN }}>{s.title}</h3>
                <span className="flex min-w-0 items-center gap-2 text-sm" style={{ color: SOFT }}>{s.level ? <><Dots level={s.level} />{t(`compatReading.level.${s.level}`)}</> : t("compatReading.partial.needsDetails")}</span>
              </div>
              <p className="mt-1 text-base leading-relaxed" style={{ color: INK }}>{s.text}</p>
            </li>
          ))}
        </ul>
      </Card>

      <Card testId="cr-guidance">
        <Overline>{t("compatReading.ui.guidanceOverline")}</Overline>
        <h2 className="mt-1 text-2xl font-semibold" style={{ color: INK }}>{t("compatReading.ui.guidanceTitle")}</h2>
        <div className="mt-5 grid gap-6 md:grid-cols-3">
          <div className="min-w-0"><h3 className="mb-2 text-lg font-semibold" style={{ color: BROWN }}>{t("compatReading.ui.colMisunderstand")}</h3><List items={r.challenges} /></div>
          <div className="min-w-0"><h3 className="mb-2 text-lg font-semibold" style={{ color: BROWN }}>{t("compatReading.ui.colPatience")}</h3><List items={r.patience} /></div>
          <div className="min-w-0"><h3 className="mb-2 text-lg font-semibold" style={{ color: BROWN }}>{t("compatReading.ui.colBond")}</h3><List items={r.guidance} /></div>
        </div>
      </Card>

      <details className="group rounded-3xl bg-[#FFF8F3] p-5 ring-1 ring-[#B96F58]/40 sm:p-6" data-testid="vedic-details">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
          <span>
            <span className="block text-xl font-semibold text-[#54202e]">{t("compatReading.vedic.title")}</span>
            <span className="mt-0.5 block text-sm text-[#805B58]">{t("compatReading.vedic.descPartial")}</span>
          </span>
          <span aria-hidden="true" className="shrink-0 text-2xl leading-none text-[#B96F58] transition-transform group-open:rotate-45">+</span>
        </summary>
        <div className="mt-5 space-y-5 text-[#45232a]">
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
    </div>
  );
};

export default PartialReading;
