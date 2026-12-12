import { useEffect, useMemo, useRef, useState } from "react";
import { useGlossary } from "@/i18n/glossary";
import { rashiWithVedic } from "@/lib/rashiNames";
import { useTranslation } from "react-i18next";
import { AlertTriangle, ChevronDown, Heart, Moon, Search, Sparkles, Star } from "lucide-react";
import { BABY_NAMES, type BabyName } from "./names";
import { filterKind, modernPicks, possibleSyllables, preferredNameFit, searchNames, suggestionsFor, KIND_LABEL, MIN_NAMES, type KindFilter } from "./matchNames";
import { useFavourites } from "./favourites";
import NameCard from "./NameCard";
import type { BabyNameResult, NamePreference } from "./types";
import type { Syllable } from "./syllables";

const heading = { fontFamily: "'Astra','Cinzel',serif" } as const;
const FIRST = 10;
const STEP = 12;

const STYLE_FILTERS: KindFilter[] = ["all", "modern", "traditional", "spiritual", "short", "unique", "nature", "mythology"];
const GENDER_FILTERS: { value: NamePreference; label: string }[] = [
  { value: "all", label: "babyName.results.genderAll" },
  { value: "boy", label: "babyName.card.boy" },
  { value: "girl", label: "babyName.card.girl" },
  { value: "neutral", label: "babyName.card.neutral" },
];

// Up to four cards a row at 1280px (xl) and five at 1536px (2xl).
const GRID = "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5";

const Fact = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <div className="rounded-2xl border border-[#54202e]/12 bg-white/75 px-3 py-3.5 text-center shadow-sm">
    <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8E4F43]">{label}</p>
    <p className="mt-1 text-lg font-bold leading-tight text-[#45232a]">{value}</p>
    {sub && <p className="mt-0.5 text-xs text-[#805B58]">{sub}</p>}
  </div>
);

const SectionTitle = ({ id, children, sub }: { id: string; children: React.ReactNode; sub?: string }) => (
  <div className="mb-5 text-center">
    <h2 id={id} className="text-2xl font-bold text-[#45232a] sm:text-3xl" style={heading}>{children}</h2>
    <span aria-hidden="true" className="mx-auto mt-2 block h-0.5 w-16 rounded-full bg-gradient-to-r from-transparent via-[#B96F58] to-transparent" />
    {sub && <p className="mx-auto mt-2 max-w-xl text-sm italic text-[#805B58]">{sub}</p>}
  </div>
);

/** A run of cards: the first ten, then "View More Names" reveals the rest in steps. */
function Group({ title, note, names, syllable, fav, first = FIRST }: { title?: string; note?: string; names: BabyName[]; syllable: Syllable; fav: ReturnType<typeof useFavourites>; first?: number }) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(first);
  return (
    <div className="mt-8 first:mt-6">
      {title && <h3 className="text-lg font-semibold text-[#54202e]">{title}</h3>}
      {note && <p className="mb-1 text-sm text-[#805B58]">{note}</p>}
      <ul className={`${GRID} mt-3`}>
        {names.slice(0, shown).map((n, i) => <NameCard key={n.name} index={i % FIRST} n={n} syllable={syllable} saved={fav.isSaved(n.name)} onToggle={fav.toggle} />)}
      </ul>
      {names.length > shown && (
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => setShown((s) => s + STEP)}
            className="inline-flex items-center gap-2 rounded-full border-2 border-[#54202e]/50 bg-white/60 px-7 py-2.5 text-sm font-bold uppercase tracking-wide text-[#54202e] transition-colors hover:bg-[#54202e] hover:text-[#FCEAE1]"
          >
            {t("babyName.results.viewMore", { count: names.length - shown })}
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function BabyNameResults({ result, preference, preferredName }: { result: BabyNameResult; preference: NamePreference; preferredName: string }) {
  const { t } = useTranslation();
  const { g } = useGlossary();
  const gl = g; // the group loops below name their loop variable `g`
  const fav = useFavourites();
  const [gender, setGender] = useState<NamePreference>(preference);
  const [kind, setKind] = useState<KindFilter>("all");
  const [query, setQuery] = useState("");
  const { nakshatra, moonRashi, tithi, paksha, masa, vara, vikramSamvat } = result.panchang;
  const sg = useMemo(() => suggestionsFor(nakshatra.name, nakshatra.pada, gender), [nakshatra.name, nakshatra.pada, gender]);
  const picks = useMemo(() => (sg ? modernPicks(sg.primary, gender) : []), [sg, gender]);
  const refine = (names: BabyName[]) => searchNames(filterKind(names, kind), query);
  const possible = useMemo(() => possibleSyllables(result.window.padas), [result.window.padas]);
  const savedNames = BABY_NAMES.filter((n) => fav.saved.includes(n.name));

  // Sections fade up as they scroll into view; skipped for reduced motion or where IntersectionObserver is missing.
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>(":scope > section, :scope > p"));
    els.forEach((el) => el.classList.add("bn-pre"));
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }),
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 },
    );
    els.forEach((el) => io.observe(el));
    return () => { io.disconnect(); els.forEach((el) => el.classList.add("is-in")); };
  }, []);

  if (!sg) {
    return (
      <section role="alert" className="mx-auto max-w-2xl rounded-2xl border border-[#9B2C1D]/30 p-5 text-center text-[#9B2C1D]">
        {t("babyName.results.noMatch", { nakshatra: g("nakshatra", nakshatra.name), pada: nakshatra.pada })}
      </section>
    );
  }

  const syl = sg.principal.syllable;
  const fit = preferredName ? preferredNameFit(preferredName, sg.principal) : null;
  const uncertain = result.nearPadaBoundary || result.timeApproximate;
  const primary = refine(sg.primary);
  const few = sg.primary.length < MIN_NAMES;
  const filtering = kind !== "all" || query.trim() !== "";

  return (
    <div ref={rootRef} data-testid="baby-results" className="space-y-12">
      {/* 1. The calculated birth details */}
      <section aria-labelledby="baby-birth-h" className="rounded-[2rem] border border-[#B96F58]/45 bg-gradient-to-b from-[#FFF4EC] to-[#FFF8F3] p-5 shadow-[0_18px_44px_-30px_rgba(84,32,46,0.5)] sm:p-8">
        <SectionTitle id="baby-birth-h" sub={t("babyName.results.born", { date: result.birth.dateOfBirth, time: result.birth.timeOfBirth, place: result.birth.place })}>{t("babyName.results.birthStar")}</SectionTitle>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <Fact label={g("term", "Janma Nakshatra")} value={g("nakshatra", nakshatra.name)} sub={t("babyName.results.lord", { planet: g("planet", nakshatra.lord) })} />
          <Fact label={g("term", "Nakshatra Pada")} value={t("babyName.results.pada", { n: nakshatra.pada })} />
          <Fact label={g("term", "Chandra Rashi")} value={rashiWithVedic(moonRashi)} />
          <Fact label={g("term", "Tithi")} value={g("tithi", tithi.name)} sub={`${g("paksha", paksha === "shukla" ? "Shukla" : "Krishna")} ${g("term", "Paksha")}`} />
          <Fact label={t("babyName.results.hinduMonth")} value={`${masa.adhika ? t("babyName.results.adhika") + " " : ""}${g("masa", masa.name)}`} sub={`${g("term", "Vikram Samvat")} ${vikramSamvat}`} />
          <Fact label={t("babyName.results.vedicWeekday")} value={g("weekday", vara.name)} />
        </div>
        <p className="mt-4 text-center text-xs text-[#805B58]">{t("babyName.results.calculatedFrom")} {result.method}.</p>
      </section>

      {/* 2. The naming syllable */}
      <section aria-labelledby="baby-syl-h" className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#6B2A0C] via-[#4A1B07] to-[#45232A] px-6 py-9 text-[#FCEAE1] shadow-[0_24px_50px_-28px_rgba(69,35,42,0.9)] sm:px-10">
        <svg aria-hidden="true" viewBox="0 0 400 400" className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 text-[#B96F58]/25">
          <circle cx="200" cy="200" r="190" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="200" cy="200" r="150" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 7" />
          <circle cx="200" cy="200" r="110" fill="none" stroke="currentColor" strokeWidth="1" />
        </svg>
        <Sparkles aria-hidden="true" className="pointer-events-none absolute bottom-5 left-6 h-6 w-6 text-[#D9A38F]/40" />
        <Moon aria-hidden="true" className="pointer-events-none absolute bottom-5 right-6 h-8 w-8 text-[#D9A38F]/30" />

        <div className="relative flex flex-col items-center gap-6 text-center md:flex-row md:gap-10 md:text-left">
          <div className="flex h-40 w-40 shrink-0 items-center justify-center rounded-full border-2 border-[#B96F58]/80 bg-[#45232A]/80 shadow-[0_0_0_10px_rgba(185,111,88,0.12),inset_0_0_30px_rgba(0,0,0,0.4)]">
            <p data-testid="baby-syllable" className="text-center text-[5.25rem] font-semibold leading-[1.4] text-[#FFF4DA]" style={{ fontFamily: "'Noto Serif Devanagari','Nirmala UI','Mangal',serif" }}>
              <span lang="hi">{syl.deva}</span>
            </p>
          </div>
          <div className="min-w-0">
            <h2 id="baby-syl-h" className="text-xs font-bold uppercase tracking-[0.24em] text-[#D9A38F]">{t("babyName.results.syllableTitle")}</h2>
            <p className="mt-2 text-5xl font-bold leading-none" style={heading}>{syl.roman}</p>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-[#FCEAE1]/90" data-testid="baby-syllable-basis">
              {t("babyName.results.syllableBasis", { nakshatra: g("nakshatra", nakshatra.name), pada: nakshatra.pada, syllable: syl.roman })}
            </p>
            {sg.principal.alternates.length > 0 && (
              <p data-testid="baby-syllable-alt" className="mt-3 max-w-lg rounded-xl bg-white/10 p-3 text-sm leading-relaxed">
                {sg.principal.note} {t("babyName.results.otherSyllable")} {sg.principal.alternates.map((a) => `${a.roman} (${a.deva})`).join(", ")}.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 3. Honest uncertainty */}
      {uncertain && (
        <section data-testid="baby-uncertain" role="note" className="rounded-2xl border border-[#B96F58] bg-[#FCEAE1] p-5 text-[#45232a]">
          <h3 className="mb-1 flex items-center gap-2 font-bold"><AlertTriangle size={18} aria-hidden="true" /> {t("babyName.results.uncertainTitle")}</h3>
          <p className="text-sm">
            {result.nearPadaBoundary
              ? t("babyName.results.nearBoundary", { minutes: result.window.minutesEitherSide })
              : t("babyName.results.approxSame", { minutes: result.window.minutesEitherSide })}
            {result.window.padas.length > 1 && ` ${t("babyName.results.eachPada")}`}
          </p>
          {result.window.padas.length > 1 && (
            <ul className="mt-2 flex flex-wrap gap-2 text-sm">
              {possible.map(({ ref, entry }) => (
                <li key={`${ref.nakshatra}${ref.pada}`} className="rounded-full bg-white/70 px-3 py-1">
                  {g("nakshatra", ref.nakshatra)} {t("babyName.results.pada", { n: ref.pada })}: <strong>{entry ? `${entry.syllable.roman} (${entry.syllable.deva})` : t("babyName.results.notInTable")}</strong>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-sm">{t("babyName.results.confirmTime")}</p>
        </section>
      )}

      {/* 4. The parent's own name, if given */}
      {fit && (
        <section data-testid="baby-fit" className="rounded-2xl border border-[#54202e]/20 bg-white/70 p-4 text-[#45232a]">
          <h3 className="font-bold text-[#54202e]">{t("babyName.results.preferredName", { name: preferredName })}</h3>
          <p className="text-sm">
            {fit.fits
              ? t("babyName.results.fits", { syllable: fit.matched!.roman })
              : t("babyName.results.noFit", { syllable: syl.roman })}{" "}
            <span className="text-[#805B58]">{t("babyName.results.spellingOnly")}</span>
          </p>
        </section>
      )}

      {/* 5. Modern picks: matching the sound, checked meaning, modern, short (hidden when it would only repeat the list) */}
      {picks.length > 0 && picks.length < sg.primary.length && !filtering && (
        <section data-testid="modern-picks" aria-labelledby="baby-picks-h" className="rounded-[2rem] border border-[#B96F58]/60 bg-gradient-to-b from-[#FFF4EC] to-[#FFF8F3] p-5 shadow-[0_18px_44px_-30px_rgba(84,32,46,0.5)] sm:p-8">
          <SectionTitle id="baby-picks-h" sub={t("babyName.results.picksSub", { syllable: syl.roman })}>
            <span className="inline-flex items-center gap-2"><Star size={22} aria-hidden="true" className="text-[#B96F58]" fill="currentColor" /> {t("babyName.results.picksTitle")}</span>
          </SectionTitle>
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-5">
            {picks.map((n, i) => <NameCard key={n.name} index={i} n={n} syllable={syl} saved={fav.isSaved(n.name)} onToggle={fav.toggle} />)}
          </ul>
        </section>
      )}

      {/* 6. The names */}
      <section aria-labelledby="baby-names-h">
        <SectionTitle id="baby-names-h" sub={t("babyName.results.collectionSub")}>
          {t("babyName.results.collectionTitle", { syllable: syl.roman })}
        </SectionTitle>

        <div className="mx-auto rounded-3xl border border-[#54202e]/12 bg-white/55 p-4 shadow-sm sm:p-5">
          <label htmlFor="baby-search" className="sr-only">{t("babyName.results.searchLabel")}</label>
          <div className="relative mx-auto max-w-[720px]">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#805B58]" />
            <input id="baby-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("babyName.results.searchPlaceholder")} className="w-full rounded-full border border-[#54202e]/25 bg-[#FFF8F3] py-2.5 pl-10 pr-4 text-[15px] text-[#45232a] outline-none focus:border-[#54202e]" />
          </div>
          <div role="group" aria-label={t("babyName.results.filterGender")} className="mt-3 flex flex-wrap justify-center gap-2">
            {GENDER_FILTERS.map((f) => (
              <button key={f.value} type="button" aria-pressed={gender === f.value} onClick={() => setGender(f.value)} className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${gender === f.value ? "border-[#54202e] bg-[#54202e] text-[#FCEAE1]" : "border-[#54202e]/30 bg-white/60 text-[#54202e] hover:bg-[#54202e]/10"}`}>
                {t(f.label)}
              </button>
            ))}
          </div>
          <div role="group" aria-label={t("babyName.results.filterStyle")} className="mt-2 flex flex-wrap justify-center gap-2">
            {STYLE_FILTERS.map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${kind === k ? "border-[#B96F58] bg-[#B96F58] text-[#45232a]" : "border-[#54202e]/30 bg-white/60 text-[#54202e] hover:bg-[#54202e]/10"}`}>
                {t(`babyName.kind.${k}`, { defaultValue: KIND_LABEL[k] })}
              </button>
            ))}
          </div>
          <p className="mt-3 text-center text-xs leading-relaxed text-[#805B58]">
            Boy and Girl also include gender-neutral names. Every name here begins with &ldquo;{syl.roman}&rdquo;. &ldquo;Unique&rdquo; is an editorial pick for uncommon but meaningful names, not a popularity ranking.
          </p>
        </div>

        <p data-testid="baby-count" className="mt-5 text-center text-sm font-semibold text-[#54202e]">
          {t(primary.length === 1 ? "babyName.results.countOne" : "babyName.results.countMany", { count: primary.length, syllable: syl.roman })}{gender !== "all" || filtering ? ` ${t("babyName.results.withFilters")}` : ""}
        </p>

        {primary.length > 0 ? (
          <Group key={`${gender}|${kind}|${query}`} names={primary} syllable={syl} fav={fav} />
        ) : (
          <p data-testid="baby-none" className="mx-auto mt-6 max-w-xl rounded-2xl border border-[#54202e]/20 bg-white/70 p-4 text-center text-sm text-[#805B58]">
            {sg.primary.length === 0
              ? t("babyName.results.noneForPreference", { syllable: syl.roman })
              : t("babyName.results.noneForFilters")}
          </p>
        )}

        {few && (
          <p data-testid="baby-few" className="mx-auto mt-8 max-w-2xl rounded-2xl bg-[#FCEAE1]/70 p-4 text-center text-sm leading-relaxed text-[#805B58]">
            Fewer than {MIN_NAMES} established names begin with &ldquo;{syl.roman}&rdquo;. Families often choose from another Pada of {nakshatra.name} when a syllable has few names, so those are added below, each labelled with its own syllable.
          </p>
        )}

        {sg.alternates.map((g) => (
          <Group key={`${g.label}|${gender}|${kind}|${query}`} title={t("babyName.results.otherTradition", { label: g.label })} note={t("babyName.results.otherTraditionNote")} names={refine(g.names)} syllable={g.syllable} fav={fav} />
        ))}
        {sg.otherPadas.map((g) => (
          <Group key={`${g.label}|${gender}|${kind}|${query}`} title={t("babyName.results.otherPadaOf", { nakshatra: gl("nakshatra", nakshatra.name) })} note={g.label} names={refine(g.names)} syllable={g.syllable} fav={fav} />
        ))}
      </section>

      {/* 7. Favourites */}
      {savedNames.length > 0 && (
        <section data-testid="baby-favourites" aria-labelledby="baby-fav-h" className="rounded-3xl border border-[#B96F58]/50 bg-[#FFF4EC] p-5">
          <h2 id="baby-fav-h" className="mb-3 flex items-center justify-center gap-2 text-xl font-bold text-[#45232a]"><Heart size={20} aria-hidden="true" fill="currentColor" /> {t("babyName.results.favourites")}</h2>
          <ul className="flex flex-wrap justify-center gap-2">
            {savedNames.map((n) => (
              <li key={n.name} className="inline-flex items-center gap-2 rounded-full bg-[#54202e] py-1 pl-4 pr-1 text-sm text-[#FCEAE1]">
                {n.name} <span lang="hi" className="opacity-80">{n.deva}</span>
                <button type="button" onClick={() => fav.toggle(n.name)} aria-label={t("babyName.card.removeFav", { name: n.name })} className="rounded-full px-2 py-0.5 hover:bg-white/20">×</button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-center text-xs text-[#805B58]">{t("babyName.results.savedHere")}</p>
        </section>
      )}

      <p className="mx-auto max-w-2xl text-center text-xs leading-relaxed text-[#805B58]">
        Naming by Nakshatra is a traditional Hindu practice and is not scientifically proven. Traditions and regions differ, so please check with your family priest. Name meanings are given in brief; please confirm any name that matters to you before you choose it. Choosing a name from these suggestions does not promise any outcome for your child.
      </p>
    </div>
  );
}
