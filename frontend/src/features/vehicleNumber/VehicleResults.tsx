import { useEffect, useMemo, useState } from "react";
import SimpleReading from "@/components/astrology/SimpleReading";
import i18n from "@/i18n";
import { useGlossary } from "@/i18n/glossary";
import { rashiWithVedic } from "@/lib/rashiNames";
import { useTranslation } from "react-i18next";
import { ChevronDown, Heart, Plus, Star, X } from "lucide-react";
import { birthNumberWorking, lifePathWorking, PLANET_BY_DIGIT, reduceNumber, themeFor } from "@/lib/numerology";
import NumberCard, { LABEL_STYLE, reducedText } from "./NumberCard";
import NumberPlate from "./NumberPlate";
import { digitsFor, parseRegistration, SCOPE_LABEL, type Scope } from "./registration";
import { FANCY_RULES, recommendWithInfo, SOURCE_LABEL } from "./recommend";
import { compatibility, evaluateDigits, explain, relationBetween, type Compatibility, type Evaluation } from "./vehicleNumerology";
import { useVehicleFavourites } from "./favourites";
import "./vehicle.css";
import { VEHICLE_TYPE_LABEL, type VehicleProfileResult, type VehicleQuery } from "./types";

const heading = { fontFamily: "Cinzel, Georgia, serif" } as const;
const FIRST = 5;
const MAX_COMPARE = 3;
const GRID = "flex flex-wrap justify-center gap-4 lg:gap-5";
const CARD_SIZE = "w-full sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2.5rem)/3)] 2xl:w-[calc((100%-3.75rem)/4)]";

const SectionTitle = ({ id, children, sub }: { id: string; children: React.ReactNode; sub?: string }) => (
  <div className="mb-5 text-center">
    <h2 id={id} className="text-2xl font-bold text-[#45232a] sm:text-3xl" style={heading}>{children}</h2>
    <span aria-hidden="true" className="mx-auto mt-2 block h-0.5 w-16 rounded-full bg-gradient-to-r from-transparent via-[#B96F58] to-transparent" />
    {sub && <p className="mx-auto mt-2 max-w-2xl text-sm italic text-[#805B58]">{sub}</p>}
  </div>
);

const Fact = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <div className="rounded-2xl border border-[#54202e]/12 bg-white/75 px-3 py-3.5 text-center shadow-sm">
    <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8E4F43]">{label}</p>
    <p className="mt-1 text-lg font-bold leading-tight text-[#45232a]">{value}</p>
    {sub && <p className="mt-0.5 text-xs text-[#805B58]">{sub}</p>}
  </div>
);

const LabelChip = ({ compat }: { compat: Compatibility }) => (
  <span data-testid="compat-label" className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${LABEL_STYLE[compat.label]}`}>{i18n.t(`vehicle.label.${compat.label}`, { defaultValue: compat.label })}</span>
);

/** One registration, evaluated with the same rules as every other number on the page. */
export interface Entry {
  key: string;
  display: string;
  digits: string;
  note?: string;
  ev: Evaluation;
  compat: Compatibility;
}

export function entryFromRaw(raw: string, scope: Scope, person: { birth: number; lifePath: number }): Entry | { error: string } {
  const r = parseRegistration(raw);
  if (!r.ok) return { error: r.error };
  const { digits, note } = digitsFor(r.value, scope);
  const ev = evaluateDigits(digits);
  if (!ev) return { error: "That number has no digits to evaluate." };
  const padNote = r.value.padded ? `Shown as ${r.value.number}: registration numbers are printed with four digits.` : undefined;
  return { key: r.value.kind === "number" ? r.value.number : r.value.display, display: r.value.display, digits, note: [note, padNote].filter(Boolean).join(" ") || undefined, ev, compat: compatibility(ev, person) };
}

const working = (ev: Evaluation) => `${ev.digits.split("").join(" + ")} = ${ev.total}${ev.chain.length > 1 ? ` → ${ev.chain.slice(1).join(" → ")}` : ""}`;

/** Digits whose planet the person's planet regards as the same or as a natural friend. */
const friendlyDigits = (refNumber: number) => {
  const root = reduceNumber(refNumber, false);
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => ["same", "friend"].includes(relationBetween(root, d).relation));
};

function ComparePanel({ entries, onRemove, onAdd }: { entries: Entry[]; onRemove: (k: string) => void; onAdd: (raw: string) => string | null }) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const add = () => {
    const e = onAdd(text);
    setErr(e ?? "");
    if (!e) setText("");
  };
  return (
    <section data-testid="compare-panel" aria-labelledby="veh-cmp-h" className="rounded-3xl border border-[#B96F58]/50 bg-gradient-to-b from-[#FFF4EC] to-[#FFF8F3] p-5 sm:p-8">
      <SectionTitle id="veh-cmp-h" sub={t("vehicle.compare.sub")}>{t("vehicle.compare.title")}</SectionTitle>
      {entries.length < MAX_COMPARE && (
        <div className="mx-auto mb-5 flex max-w-md items-start gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="veh-cmp-add" className="sr-only">{t("vehicle.compare.addLabel")}</label>
            <input id="veh-cmp-add" value={text} maxLength={20} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder={t("vehicle.compare.addPlaceholder")} className="w-full rounded-xl border border-[#54202e]/25 bg-white/70 px-4 py-2.5 text-[15px] text-[#45232a] outline-none focus:border-[#54202e]" />
            {err && <p role="alert" className="mt-1 text-sm text-[#9B2C1D]">⚠ {err}</p>}
          </div>
          <button type="button" onClick={add} className="inline-flex items-center gap-1.5 rounded-xl bg-[#54202e] px-4 py-2.5 text-sm font-bold text-[#FCEAE1]"><Plus size={14} aria-hidden="true" /> {t("vehicle.compare.add")}</button>
        </div>
      )}
      {entries.length === 0 ? (
        <p className="text-center text-sm text-[#805B58]">{t("vehicle.compare.empty")}</p>
      ) : (
        <ul className={`grid grid-cols-1 gap-5 ${entries.length === 1 ? "" : entries.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
          {entries.map((e) => (
            <li key={e.key} data-testid="compare-column" className="flex flex-col gap-3 rounded-3xl border border-[#54202e]/15 bg-[#FFF8F3] p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <LabelChip compat={e.compat} />
                <button type="button" onClick={() => onRemove(e.key)} aria-label={t("vehicle.card.removeCompare", { number: e.display })} className="rounded-full p-1 text-[#54202e] hover:bg-[#54202e]/10"><X size={16} aria-hidden="true" /></button>
              </div>
              <NumberPlate number={e.display} size="sm" />
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                <div><dt className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#8E4F43]">{t("vehicle.results.digitsEvaluated")}</dt><dd className="font-semibold text-[#45232a]">{e.digits}</dd></div>
                <div><dt className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#8E4F43]">{t("vehicle.results.digitSum")}</dt><dd className="font-semibold text-[#45232a]">{e.ev.total}</dd></div>
                <div><dt className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#8E4F43]">{t("vehicle.results.numerologyNumber")}</dt><dd className="font-semibold text-[#45232a]">{reducedText(e.ev)}</dd></div>
                <div><dt className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#8E4F43]">{t("vehicle.results.planet")}</dt><dd className="font-semibold text-[#45232a]">{e.ev.symbol} {e.ev.planet}</dd></div>
              </dl>
              <p className="text-sm text-[#45232a]"><span className="font-semibold text-[#54202e]">{e.ev.theme.keywords}.</span> {e.ev.theme.text}</p>
              <ul className="space-y-1 text-[13.5px] leading-snug text-[#805B58]">{explain(e.ev, e.compat).map((l) => <li key={l}>{l}</li>)}</ul>
              {e.note && <p className="text-xs text-[#805B58]">{e.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function VehicleResults({ profile, query, onHeadline }: { profile: VehicleProfileResult; query: VehicleQuery; /** Reports the number this result is about (the checked number, else the best recommendation) so the page can show it on the plate illustration. */ onHeadline?: (number: string) => void }) {
  const { t } = useTranslation();
  const { g } = useGlossary();
  const fav = useVehicleFavourites();
  const [more, setMore] = useState(false);
  const bw = useMemo(() => birthNumberWorking(query.dateOfBirth), [query.dateOfBirth]);
  const lw = useMemo(() => lifePathWorking(query.dateOfBirth), [query.dateOfBirth]);
  const person = useMemo(() => ({ birth: bw.result, lifePath: lw.result }), [bw.result, lw.result]);
  const { nakshatra, moonRashi, tithi, paksha, masa, vara, vikramSamvat } = profile.panchang;

  const info = useMemo(() => recommendWithInfo({ person, dob: query.dateOfBirth, preferred: query.preferred || undefined, range: query.range ?? undefined, limit: 8 }), [person, query.dateOfBirth, query.preferred, query.range]);
  const recs = info.items;
  const existing = useMemo(() => (query.mode === "check" ? entryFromRaw(query.existing, query.scope, person) : null), [query, person]);

  const headline = existing && !("error" in existing) ? existing.display : recs[0]?.number ?? "";
  useEffect(() => { onHeadline?.(headline); }, [headline, onHeadline]);

  const initial = useMemo(() => {
    const out: Entry[] = [];
    for (const raw of query.compare) { const e = entryFromRaw(raw, query.scope, person); if (!("error" in e) && !out.some((x) => x.key === e.key)) out.push(e); }
    return out.slice(0, MAX_COMPARE);
  }, [query.compare, query.scope, person]);
  const [compare, setCompare] = useState<Entry[]>(initial);

  const addByRaw = (raw: string): string | null => {
    const e = entryFromRaw(raw, query.scope, person);
    if ("error" in e) return e.error;
    if (compare.some((x) => x.key === e.key)) return "That number is already in the comparison.";
    if (compare.length >= MAX_COMPARE) return "You can compare up to three numbers.";
    setCompare((c) => [...c, e]);
    return null;
  };
  const toggleCompare = (n: string) => {
    if (compare.some((x) => x.key === n)) setCompare((c) => c.filter((x) => x.key !== n));
    else addByRaw(n);
  };
  const removeCompare = (k: string) => setCompare((c) => c.filter((x) => x.key !== k));

  const shown = more ? recs : recs.slice(0, FIRST);
  const cardFor = (c: (typeof recs)[number]) => (
    <NumberCard
      key={c.number}
      className={CARD_SIZE}
      number={c.number}
      evaluation={c.evaluation}
      compat={c.compat}
      tag={c.source === "everyday" ? undefined : SOURCE_LABEL[c.source]}
      everyday
      saved={fav.isSaved(c.number)}
      onToggleSave={fav.toggle}
      inCompare={compare.some((x) => x.key === c.number)}
      compareFull={compare.length >= MAX_COMPARE}
      onToggleCompare={toggleCompare}
    />
  );

  const savedEntries = fav.saved.map((n) => entryFromRaw(n, "number", person)).filter((e): e is Entry => !("error" in e));
  const first = query.name.trim().split(/\s+/)[0];
  const birthTheme = themeFor(person.birth);
  const lifeTheme = themeFor(person.lifePath);
  const birthRoot = reduceNumber(person.birth, false);
  const lifeRoot = reduceNumber(person.lifePath, false);
  const nodeNote = [birthRoot, lifeRoot].some((r) => r === 4 || r === 7);

  return (
    <div data-testid="vehicle-results" className="space-y-8 lg:space-y-10">
      <div className="grid gap-6 lg:grid-cols-2 lg:items-stretch">
      <section data-testid="vehicle-in-short" aria-label={t("vehicle.short.title")} style={{ "--i": 0 } as React.CSSProperties} className="veh-rise rounded-3xl border border-[#B96F58]/45 bg-[#FFF4EC] p-5 sm:p-7">
        <h2 className="mb-3 text-xl font-bold text-[#54202e] sm:text-2xl" style={heading}>{t("vehicle.short.title")}</h2>
        <SimpleReading
          testId="vehicle-reading"
          reading={{
            summary: t("vehicle.short.summary", { birth: person.birth, birthKeywords: (birthTheme as { keywords: string }).keywords, life: person.lifePath, lifeKeywords: (lifeTheme as { keywords: string }).keywords }),
            positives: [t("vehicle.short.friendly", { birth: person.birth, birthDigits: friendlyDigits(person.birth).join(", "), life: person.lifePath, lifeDigits: friendlyDigits(person.lifePath).join(", ") })],
            guidance: [t("vehicle.short.guide1"), t("vehicle.short.guide2"), t("vehicle.short.guide3")],
            advanced: [["steps.digits", "steps.digitsNote"], ["steps.total", "steps.totalNote"], ["steps.reduce", "steps.reduceNote"], ["steps.planet", "steps.planetNote"]].map(([a, b]) => ({ term: t(`vehicle.results.${a}`), plain: t(`vehicle.results.${b}`) })),
          }}
        />
      </section>
      {/* A. Your birth profile */}
      <section aria-labelledby="veh-birth-h" style={{ "--i": 1 } as React.CSSProperties} className="veh-rise rounded-3xl border border-[#B96F58]/45 bg-gradient-to-b from-[#FFF4EC] to-[#FFF8F3] p-5 shadow-[0_18px_44px_-30px_rgba(84,32,46,0.5)] sm:p-7">
        <SectionTitle id="veh-birth-h" sub={first ? t("vehicle.results.bornNamed", { name: first, date: profile.birth.dateOfBirth, time: profile.birth.timeOfBirth, place: profile.birth.place }) : t("vehicle.results.born", { date: profile.birth.dateOfBirth, time: profile.birth.timeOfBirth, place: profile.birth.place })}>{t("vehicle.results.birthProfile")}</SectionTitle>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Fact label={g("term", "Janma Nakshatra")} value={g("nakshatra", nakshatra.name)} sub={t("babyName.results.lord", { planet: g("planet", nakshatra.lord) })} />
          <Fact label={g("term", "Nakshatra Pada")} value={t("babyName.results.pada", { n: nakshatra.pada })} />
          <Fact label={g("term", "Chandra Rashi")} value={rashiWithVedic(moonRashi)} />
          <Fact label={g("term", "Tithi")} value={g("tithi", tithi.name)} sub={`${g("paksha", paksha === "shukla" ? "Shukla" : "Krishna")} ${g("term", "Paksha")}`} />
          <Fact label={t("babyName.results.hinduMonth")} value={`${masa.adhika ? t("babyName.results.adhika") + " " : ""}${g("masa", masa.name)}`} sub={`${g("term", "Vikram Samvat")} ${vikramSamvat}`} />
          <Fact label={t("babyName.results.vedicWeekday")} value={g("weekday", vara.name)} />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div data-testid="birth-number" className="rounded-2xl border border-[#54202e]/12 bg-white/75 p-4 text-center">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8E4F43]">{t("vehicle.results.birthNumber")}</p>
            <p className="text-3xl font-bold text-[#45232a]" style={heading}>{person.birth}</p>
            <p className="text-xs text-[#805B58]">{t("vehicle.results.dayOfBirth")} {bw.day}{bw.chain.length > 1 ? ` → ${bw.chain.slice(1).join(" → ")}` : ""} · {PLANET_BY_DIGIT[birthRoot].symbol} {g("planet", PLANET_BY_DIGIT[birthRoot].planet)}</p>
          </div>
          <div data-testid="life-path" className="rounded-2xl border border-[#54202e]/12 bg-white/75 p-4 text-center">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8E4F43]">{t("vehicle.results.lifePathNumber")}</p>
            <p className="text-3xl font-bold text-[#45232a]" style={heading}>{person.lifePath}</p>
            <p className="text-xs text-[#805B58]">{lw.digits.join(" + ")} = {lw.total}{lw.chain.length > 1 ? ` → ${lw.chain.slice(1).join(" → ")}` : ""} · {PLANET_BY_DIGIT[lifeRoot].symbol} {g("planet", PLANET_BY_DIGIT[lifeRoot].planet)}</p>
          </div>
        </div>
        <p className="mt-4 text-center text-sm leading-relaxed text-[#805B58]">
          Your Nakshatra, Pada, Rashi, Tithi, month and weekday are calculated from your exact date, time and birthplace ({profile.method}). Your Birth Number and Life Path come from your date of birth. The Panchang details describe you; they are not part of the number calculation, because no verified traditional rule links a Nakshatra to registration digits.
        </p>
        {query.vehicleType && <p className="mt-1 text-center text-xs text-[#805B58]">{t("vehicle.results.vehicleType")}: {t(`vehicle.type.${query.vehicleType}`, { defaultValue: VEHICLE_TYPE_LABEL[query.vehicleType] })}</p>}
      </section>
      </div>

      {/* B. Your vehicle number profile */}
      <section aria-labelledby="veh-method-h" style={{ "--i": 2 } as React.CSSProperties} className="veh-rise relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#722E40] via-[#54202E] to-[#45232A] px-5 py-7 text-[#FFF4EC] shadow-[0_24px_50px_-28px_rgba(69,35,42,0.9)] sm:px-9 sm:py-8">
        <svg aria-hidden="true" viewBox="0 0 400 400" className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 text-[#B96F58]/25">
          <circle cx="200" cy="200" r="190" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="200" cy="200" r="150" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 7" />
          <circle cx="200" cy="200" r="110" fill="none" stroke="currentColor" strokeWidth="1" />
        </svg>
        <div className="relative">
          <h2 id="veh-method-h" className="text-center text-2xl font-bold text-[#FFF4EC] sm:text-3xl" style={heading}>{t("vehicle.results.profileTitle")}</h2>
          <p className="mx-auto mt-1 max-w-2xl text-center text-sm text-[#FCEAE1]/85">{t("vehicle.results.profileSub")}</p>

          <ol className="mx-auto mt-6 grid max-w-4xl grid-cols-2 gap-3 text-center sm:grid-cols-4">
            {[["steps.digits", "steps.digitsNote"], ["steps.total", "steps.totalNote"], ["steps.reduce", "steps.reduceNote"], ["steps.planet", "steps.planetNote"]].map(([title, note], i) => (
              <li key={title} className="rounded-2xl bg-white/10 px-3 py-3">
                <span className="mx-auto mb-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#B96F58] text-sm font-bold text-[#45232a]">{i + 1}</span>
                <p className="font-semibold text-[#D9A38F]">{t(`vehicle.results.${title}`)}</p>
                <p className="text-xs leading-snug text-[#FCEAE1]/85">{t(`vehicle.results.${note}`)}</p>
              </li>
            ))}
          </ol>

          <div className="mx-auto mt-6 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-2">
            {[[t("vehicle.results.birthNumber"), person.birth, birthTheme, birthRoot], [t("vehicle.results.lifePath"), person.lifePath, lifeTheme, lifeRoot]].map(([label, n, theme, root]) => (
              <div key={label as string} className="rounded-2xl bg-white/10 p-4">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#D9A38F]">{label as string} {n as number} · {PLANET_BY_DIGIT[root as number].symbol} {g("planet", PLANET_BY_DIGIT[root as number].planet)}</p>
                <p className="mt-1 text-sm font-semibold">{(theme as { keywords: string }).keywords}</p>
                <p className="mt-1 text-sm leading-snug text-[#FCEAE1]/90">{(theme as { text: string }).text}</p>
                <p className="mt-2 text-xs text-[#D9A38F]">{t("vehicle.results.friendly")} {friendlyDigits(n as number).join(", ")}</p>
              </div>
            ))}
          </div>

          <p data-testid="method-summary" className="mx-auto mt-6 max-w-4xl text-center text-sm leading-relaxed text-[#FCEAE1]/90">
            <strong>Numerology method, not a Panchang calculation.</strong> A number's digits are added and reduced to one number, which maps to a planet by the common Indian numerology table (1 Sun, 2 Moon, 3 Jupiter, 4 Rahu, 5 Mercury, 6 Venus, 7 Ketu, 8 Saturn, 9 Mars). That planet is compared with the planets of your Birth Number and your Life Path using natural planetary friendship from Brihat Parashara Hora Shastra. The scoring (the same number +2, a natural friend +1, neutral 0, not a natural friend −1) and the labels (3 or 4 Strong, 2 Good, 0 or 1 Neutral, below 0 Less aligned) are Bhagya's own way of summarising that comparison, not a classical rule. No percentages are used.
            {nodeNote && " Rahu (4) and Ketu (7) are not in that text, so they are read by a common convention, like Saturn and Mars."}
          </p>
          <p className="mx-auto mt-2 max-w-4xl text-center text-xs text-[#FCEAE1]/75">{t("vehicle.results.evaluating", { scope: t(`vehicle.scope.${query.scope}`, { defaultValue: SCOPE_LABEL[query.scope] }).toLowerCase() })} {t("vehicle.results.notGuarantee")}</p>
        </div>
      </section>

      {/* D. Check an existing vehicle number */}
      {query.mode === "check" && existing && !("error" in existing) && (
        <section data-testid="existing-check" aria-labelledby="veh-existing-h" className="rounded-3xl border border-[#B96F58]/60 bg-gradient-to-b from-[#FFF4EC] to-[#FFF8F3] p-5 shadow-[0_18px_44px_-30px_rgba(84,32,46,0.5)] sm:p-8">
          <SectionTitle id="veh-existing-h">{t("vehicle.results.existingTitle")}</SectionTitle>
          <NumberPlate number={existing.display} size="lg" />
          <div className="mx-auto mt-5 grid max-w-4xl grid-cols-2 gap-3 md:grid-cols-4">
            <Fact label={t("vehicle.results.digitsEvaluated")} value={existing.digits} />
            <Fact label={t("vehicle.results.digitSum")} value={String(existing.ev.total)} sub={working(existing.ev)} />
            <Fact label={t("vehicle.results.numerologyNumber")} value={reducedText(existing.ev)} sub={existing.ev.master ? t("vehicle.results.masterNumber") : undefined} />
            <Fact label={t("vehicle.results.planet")} value={`${existing.ev.symbol} ${g("planet", existing.ev.planet)}`} />
          </div>
          {existing.note && <p className="mt-3 text-center text-xs text-[#805B58]">{existing.note}</p>}
          <div className="mx-auto mt-5 max-w-4xl space-y-3 rounded-2xl bg-white/70 p-5">
            <div className="flex flex-wrap items-center gap-2"><LabelChip compat={existing.compat} /><span className="text-sm font-semibold text-[#54202e]">{existing.ev.theme.keywords}</span></div>
            <p className="text-[15px] leading-snug text-[#45232a]">{existing.ev.theme.text}</p>
            <ul className="space-y-1.5 text-[14.5px] leading-snug text-[#45232a]">{explain(existing.ev, existing.compat).map((l) => <li key={l}>{l}</li>)}</ul>
            <p data-testid="existing-meaning" className="text-[14.5px] leading-relaxed text-[#805B58]">
              {existing.compat.label === "Strong match" || existing.compat.label === "Good match"
                ? "Under this method, your number sits comfortably with your Birth Number and Life Path."
                : existing.compat.label === "Neutral match"
                  ? "Under this method, your number is neither especially close to nor far from your Birth Number and Life Path."
                  : `Under this method this number scores below neutral, because ${existing.compat.lines.filter((l) => l.relation === "enemy").map((l) => `your ${l.ref} ${l.refNumber} (${l.refPlanet}) does not regard ${existing.ev.planet} as a natural friend`).join(" and ")}. That is one traditional reading of two numbers. It says nothing about the vehicle itself, and nothing here suggests you should change your number.`}{" "}
              This is traditional numerology, not a guarantee of any outcome.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => toggleCompare(existing.key)} className="rounded-full border border-[#54202e]/30 px-4 py-1.5 text-sm font-semibold text-[#54202e] hover:bg-[#54202e]/10">{compare.some((x) => x.key === existing.key) ? t("vehicle.results.removeFromComparison") : t("vehicle.results.compareWithOthers")}</button>
            </div>
          </div>
        </section>
      )}

      {/* Comparison first when that is what the user came to do */}
      {query.mode === "compare" && <ComparePanel entries={compare} onRemove={removeCompare} onAdd={addByRaw} />}

      {/* C. Your recommended vehicle numbers */}
      <section aria-labelledby="veh-rec-h" style={{ "--i": 3 } as React.CSSProperties} className="veh-rise">
        <SectionTitle id="veh-rec-h" sub={query.mode === "find" ? t("vehicle.results.recSubFind") : t("vehicle.results.recSubOther")}>
          <span className="inline-flex items-center gap-2"><Star size={22} aria-hidden="true" className="text-[#B96F58]" fill="currentColor" /> {t("vehicle.results.recTitle")}</span>
        </SectionTitle>
        {info.rangeFallback && <p data-testid="range-note" className="mx-auto mb-4 max-w-2xl rounded-xl bg-[#FCEAE1]/70 p-3 text-center text-sm text-[#805B58]">{t("vehicle.results.rangeNote")}</p>}
        {info.preferredFancy.length > 0 && <p data-testid="preferred-note" className="mx-auto mb-4 max-w-2xl rounded-xl bg-[#FCEAE1]/70 p-3 text-center text-sm text-[#805B58]">Your preferred number {query.preferred} is a special-pattern number ({info.preferredFancy.join(", ").toLowerCase()}). Numbers like this are often premium, so we do not recommend them, but you can still read it with “Check my existing vehicle number” or add it to Compare.</p>}
        {recs.length === 0 ? (
          <p data-testid="rec-none" className="mx-auto max-w-xl rounded-2xl border border-[#54202e]/20 bg-white/70 p-4 text-center text-sm text-[#805B58]">{t("vehicle.results.recNone")}</p>
        ) : (
          <>
            <ul data-testid="rec-list" className={GRID}>{shown.map(cardFor)}</ul>
            <details data-testid="left-out" className="mx-auto mt-5 max-w-2xl rounded-xl border border-[#54202e]/15 bg-white/50 p-3 text-sm text-[#805B58]">
              <summary className="cursor-pointer text-center font-semibold text-[#54202e]">{t("vehicle.results.leftOutTitle")}</summary>
              <p className="mt-2">We suggest everyday numbers. These patterns are often sold as premium or fancy numbers, so we leave them out of the suggestions. You can still check any of them yourself.</p>
              <ul className="mt-2 grid gap-1 sm:grid-cols-2">{FANCY_RULES.map((r) => <li key={r.id}><span className="font-semibold">{r.label}</span>, {r.description}</li>)}</ul>
              <p className="mt-2 text-xs text-[#805B58]">A number that simply contains a repeated digit, such as 2655 or 3118, is not left out.</p>
            </details>
            {recs.length > FIRST && (
              <div className="mt-6 text-center">
                <button type="button" aria-expanded={more} onClick={() => setMore((v) => !v)} className="inline-flex items-center gap-2 rounded-full border-2 border-[#54202e]/50 bg-white/60 px-7 py-2.5 text-sm font-bold uppercase tracking-wide text-[#54202e] transition-colors hover:bg-[#54202e] hover:text-[#FCEAE1]">
                  {more ? t("vehicle.results.showFewer") : t("vehicle.results.viewMore", { count: recs.length - FIRST })}
                  <ChevronDown size={16} aria-hidden="true" className={more ? "rotate-180" : ""} />
                </button>
              </div>
            )}
          </>
        )}
        <p data-testid="availability-note" className="mx-auto mt-5 max-w-2xl text-center text-xs leading-relaxed text-[#805B58]">
          {t("vehicle.results.availability")}
        </p>
      </section>

      {query.mode !== "compare" && compare.length > 0 && <ComparePanel entries={compare} onRemove={removeCompare} onAdd={addByRaw} />}

      {/* Saved numbers */}
      {savedEntries.length > 0 && (
        <section data-testid="saved-numbers" aria-labelledby="veh-saved-h" className="rounded-3xl border border-[#B96F58]/50 bg-[#FFF4EC] p-5">
          <h2 id="veh-saved-h" className="mb-3 flex items-center justify-center gap-2 text-xl font-bold text-[#45232a]"><Heart size={20} aria-hidden="true" fill="currentColor" /> {t("vehicle.results.savedTitle")}</h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {savedEntries.map((e) => (
              <li key={e.key} className="flex flex-col items-center gap-2 rounded-2xl border border-[#54202e]/15 bg-white/70 p-3">
                <NumberPlate number={e.display} size="sm" />
                <LabelChip compat={e.compat} />
                <div className="flex gap-2">
                  <button type="button" onClick={() => toggleCompare(e.key)} disabled={!compare.some((x) => x.key === e.key) && compare.length >= MAX_COMPARE} aria-label={t("vehicle.results.compareSaved", { number: e.display })} className="rounded-full border border-[#54202e]/30 px-3 py-1 text-xs font-semibold text-[#54202e] hover:bg-[#54202e]/10 disabled:opacity-50">{compare.some((x) => x.key === e.key) ? t("vehicle.results.inComparison") : t("vehicle.card.compare")}</button>
                  <button type="button" onClick={() => fav.toggle(e.key)} aria-label={t("vehicle.card.removeSaved", { number: e.display })} className="rounded-full border border-[#54202e]/30 px-3 py-1 text-xs font-semibold text-[#54202e] hover:bg-[#54202e]/10">{t("common.remove")}</button>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-center text-xs text-[#805B58]">{t("vehicle.results.savedNote")}</p>
        </section>
      )}

      <p className="mx-auto max-w-2xl text-center text-xs leading-relaxed text-[#805B58]">
        {t("vehicle.results.disclaimer")}
      </p>
    </div>
  );
}
