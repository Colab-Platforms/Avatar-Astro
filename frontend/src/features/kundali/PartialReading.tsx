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
// English only for now, like the full reading; the dosha names and backend notes are translated where they already exist.

const LEVEL_LABEL = { strong: "Strong", steady: "Steady", growing: "Growing" } as const;
const span = (low: number, high: number) => (low === high ? `${low}` : `${low} to ${high}`);
const orList = (v: string[]) => v.map((s) => rashiWithVedic(s)).join(" or ");
const DOSHA_TEXT = { absent: "Not present", present: "Present", cancelled: "Present, with a classical exception", uncertain: "Depends on the missing birth details" } as const;

const PartialProfile = ({ name, p, n }: { name: string; p: PartialPerson; n: 1 | 2 }) => {
  const full = p.moonSigns.length === 1 ? affectionProfile(name, p.moonSigns[0], p.venusSign) : null;
  if (full) return <ProfileCard p={full} n={n} />;
  const shows = venusStyle(p.venusSign);
  return (
    <article className="rounded-2xl bg-[#F5E9D6]/60 p-5 ring-1 ring-[#592209]/10" data-testid={`cr-profile-${n}`}>
      <h3 className="text-xl font-semibold" style={{ color: BROWN }}>{name}</h3>
      <p className="mt-2 text-base leading-relaxed" style={{ color: INK }}>
        {name}&rsquo;s Moon could be in {orList(p.moonSigns)} on this date, so their emotional style is not described. Adding their birth time and place settles it.
      </p>
      {shows && (
        <p className="mt-3 text-base leading-relaxed" style={{ color: INK }}>
          <span className="block text-sm font-semibold" style={{ color: BROWN }}>Tends to show affection (Venus in {rashiWithVedic(p.venusSign!)})</span>
          {shows.charAt(0).toUpperCase() + shows.slice(1)}.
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
  const score = r.min === r.max ? `${r.min}` : `${r.min}–${r.max}`;

  return (
    <div className="space-y-6" data-testid="partial-reading">
      <Card testId="cr-overview" className="text-center">
        <Overline>Your relationship reading</Overline>
        <h2 className="mt-2 text-2xl font-semibold sm:text-3xl" style={{ color: INK }}>{d1} <span style={{ color: GOLD }}>&amp;</span> {d2}</h2>
        <div className="my-4"><Ornament /></div>
        <Bond total={score} first={d1} second={d2} />
        <p className="mx-auto mt-4 max-w-[640px] text-lg leading-relaxed" style={{ color: INK }} data-testid="cr-summary">{r.summary}</p>
        <div className="mx-auto mt-4 max-w-[620px] rounded-2xl bg-[#FFF4DF] p-4 ring-1 ring-[#C9873A]/50" data-testid="partial-notice">
          <p className="text-sm leading-relaxed" style={{ color: BROWN }}>
            This is not a full-precision reading. Guna Milan is based on the Moon, which moves through the day, and birth charts need both time and place. Nothing has been assumed for what you left out.
          </p>
          <button type="button" onClick={onAddDetails} className="mt-3 rounded-full bg-[#592209] px-5 py-2 text-sm font-semibold text-[#F5E9D6]">Add birth time and place</button>
        </div>
      </Card>

      <Card testId="cr-affection">
        <Overline>How each of you loves</Overline>
        <h2 className="mt-1 text-2xl font-semibold" style={{ color: INK }}>Affection and emotional style</h2>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: SOFT }}>
          These are tendencies from each person&rsquo;s Moon and Venus signs. They are not measurements of real feelings, and astrology cannot say who loves more.
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {people.map(([name, p], i) => <PartialProfile key={name + i} name={name} p={p} n={(i + 1) as 1 | 2} />)}
        </div>
        {r.elementNote && <p className="mt-4 text-base leading-relaxed" style={{ color: INK }}>{r.elementNote}</p>}
      </Card>

      <Card testId="cr-strengths">
        <Overline>Where you connect</Overline>
        <h2 className="mt-1 text-2xl font-semibold" style={{ color: INK }}>Relationship strengths</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-5 md:grid-cols-2">
          {r.strengths.map((s) => (
            <li key={s.id} data-testid={`cr-area-${s.id}`}>
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-lg font-semibold" style={{ color: BROWN }}>{s.title}</h3>
                <span className="flex shrink-0 items-center gap-2 text-sm" style={{ color: SOFT }}>{s.level ? <><Dots level={s.level} />{LEVEL_LABEL[s.level]}</> : "Needs birth details"}</span>
              </div>
              <p className="mt-1 text-base leading-relaxed" style={{ color: INK }}>{s.text}</p>
            </li>
          ))}
        </ul>
      </Card>

      <Card testId="cr-guidance">
        <Overline>Growing together</Overline>
        <h2 className="mt-1 text-2xl font-semibold" style={{ color: INK }}>Challenges and guidance</h2>
        <div className="mt-5 grid gap-6 md:grid-cols-3">
          <div><h3 className="mb-2 text-lg font-semibold" style={{ color: BROWN }}>Where misunderstandings can start</h3><List items={r.challenges} /></div>
          <div><h3 className="mb-2 text-lg font-semibold" style={{ color: BROWN }}>Where patience helps</h3><List items={r.patience} /></div>
          <div><h3 className="mb-2 text-lg font-semibold" style={{ color: BROWN }}>Ways to strengthen your bond</h3><List items={r.guidance} /></div>
        </div>
      </Card>

      <details className="group rounded-3xl bg-[#FBF5EC] p-5 ring-1 ring-[#C9873A]/40 sm:p-6" data-testid="vedic-details">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
          <span>
            <span className="block text-xl font-semibold text-[#592209]">Explore your Vedic compatibility</span>
            <span className="mt-0.5 block text-sm text-[#6B4A37]">The eight Kootas, Doshas, any charts that could be drawn and what could not be calculated.</span>
          </span>
          <span aria-hidden="true" className="shrink-0 text-2xl leading-none text-[#C9873A] transition-transform group-open:rotate-45">+</span>
        </summary>
        <div className="mt-5 space-y-5 text-[#301607]">
          <div>
            <h3 className="mb-2 text-lg font-semibold text-[#592209]">Ashtakoota: possible points</h3>
            <table className="w-full text-left text-base" data-testid="guna-table">
              <tbody>
                {res.kootas.map((k) => (
                  <tr key={k.koota} className="border-t border-[#592209]/15">
                    <th scope="row" className="py-1.5 pr-3 font-semibold">{tbName(t, k.koota)}</th>
                    <td className="py-1.5 text-right">{span(k.low, k.high)} / {k.max}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h3 className="mb-2 text-lg font-semibold text-[#592209]">Doshas</h3>
            <ul className="space-y-1 text-base">
              {res.doshas.map((d) => <li key={d.name}><strong>{tbName(t, d.name)}:</strong> {DOSHA_TEXT[d.status]}</li>)}
              <li><strong>Mangal Dosha:</strong> {res.mangalVerdict ? tb(t, g, res.mangalVerdict) : "Needs birth time and place for both people."}</li>
              {!res.mangalVerdict && people.map(([name, p]) => p.mangal && <li key={name}>{name}: {tb(t, g, p.mangal.note)}</li>)}
            </ul>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            {people.map(([name, p], i) => (
              <div key={name + i}>
                <p className="mb-1 text-center font-semibold">{name}</p>
                {p.chart ? <D1Chart k={p.chart} /> : <p className="text-center text-sm text-[#6B4A37]">No birth chart: it needs both birth time and place.</p>}
              </div>
            ))}
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-[#6B4A37]" data-testid="partial-limitations">
            {res.limitations.map((x) => <li key={x}>{x.replace("First person", na).replace("Second person", nb)}</li>)}
          </ul>
        </div>
      </details>
    </div>
  );
};

export default PartialReading;
