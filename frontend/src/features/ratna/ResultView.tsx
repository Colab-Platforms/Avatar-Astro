import AskDivyaSection from "@/features/guru/AskDivyaSection";
import { ratnaContext } from "@/features/guru/contexts";
import Accordion from "./Accordion";
import RatnaInShort from "./RatnaInShort";
import { useRatnaText } from "./ratnaText";
import ProfilePanels from "./ProfilePanels";
import GemStage, { GemIllustration } from "./GemStage";
import RatnaCard, { FactGrid, StoneName } from "./RatnaCard";
import ResultHero from "./ResultHero";
// SHOP TEMPORARILY HIDDEN: import ShopSections from "./ShopSections";
import RatnaSummary from "./RatnaSummary";
import { stoneLabel } from "./ratnaCatalog";
import { ordinal, utcLabel } from "./format";
import type { RatnaResult } from "./types";

export { GemIllustration };

const step = (i: number) => ({ ["--i" as string]: Math.min(i, 6) }) as React.CSSProperties;

/* ---------------------------------------------------------------- */

const Alternatives = ({ result }: { result: RatnaResult }) => {
  const { t } = useRatnaText();
  const an = result.recommendation?.analysis;
  if (!an) return null;
  return (
    <section className="ratna-reveal space-y-3" style={step(5)} aria-labelledby="ratna-alt-h" data-testid="ratna-alternatives">
      <h2 id="ratna-alt-h" className="font-home-serif text-xl font-semibold text-[#54202e] sm:text-2xl">
        {t("ratnaResult.alternatives.title")}
      </h2>
      {an.alternatives.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {an.alternatives.map((a, i) => (
            <RatnaCard key={a.planet} a={a} index={i} />
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-[#54202e]/20 bg-[#FFF8F3] px-4 py-3 text-[#805B58]">
          {t("ratnaResult.alternatives.none")}
        </p>
      )}
    </section>
  );
};

const Cautioned = ({ result }: { result: RatnaResult }) => {
  const { t, n } = useRatnaText();
  const an = result.recommendation?.analysis;
  if (!an || an.cautionedStones.length === 0) return null;
  return (
    <section className="ratna-reveal space-y-3" style={step(5)} aria-labelledby="ratna-caution-h" data-testid="ratna-cautioned">
      <h2 id="ratna-caution-h" className="font-home-serif text-xl font-semibold text-[#54202e] sm:text-2xl">
        {t("ratnaResult.cautioned.title")}
      </h2>
      <p className="text-sm text-[#805B58]">
        {t("ratnaResult.cautioned.intro")}
      </p>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {an.cautionedStones.map((a, i) => (
          <RatnaCard key={a.planet} a={a} index={i} />
        ))}
      </ul>
      {an.notIndicated.length > 0 && (
        <p className="text-sm text-[#805B58]">
          {t("ratnaResult.cautioned.noBasis", { list: an.notIndicated.map(n.planet).join(", ") })}
        </p>
      )}
    </section>
  );
};

export const MethodDisclosure = ({ result }: { result: RatnaResult }) => {
  const { t, g, r, n } = useRatnaText();
  const rec = result.recommendation;
  const { method, birth, dateBased, wearing } = result;
  return (
    <Accordion title={t("ratnaResult.how.title")}>
      <p>
        <strong>{r(method.name)}.</strong> {r(method.summary)}
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>{t("ratnaResult.how.zodiac")}: {r(method.zodiac)}</li>
        <li>{t("ratnaResult.how.ayanamsa")}: {r(method.ayanamsa)}</li>
        <li>{t("ratnaResult.how.houses")}: {r(method.houses)}</li>
        <li>{t("ratnaResult.how.nodes")}: {r(method.nodes)}</li>
        <li>{t("ratnaResult.how.engine")}: {r(method.engine)}</li>
        <li>
          {t(dateBased ? "ratnaResult.how.dateAndPlace" : "ratnaResult.how.instant")}: {birth.dateOfBirth}
          {birth.timeOfBirth ? ` ${birth.timeOfBirth}` : ""} · {birth.place} ({birth.timeZone}
          {birth.utcOffsetMinutes != null ? `, ${utcLabel(birth.utcOffsetMinutes)}` : ""})
        </li>
      </ul>

      {dateBased && (
        <>
          <p>{r(dateBased.rule)}</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[320px] text-left text-base">
              <caption className="pb-1 text-left text-[#805B58]">{t("ratnaResult.how.tableCaption")}</caption>
              <thead className="text-[#805B58]">
                <tr>
                  <th className="py-1 pr-3">{t("ratnaResult.weekday")}</th>
                  <th className="py-1 pr-3">{t("ratnaResult.how.planet")}</th>
                  <th className="py-1">{t("ratnaResult.how.ratna")}</th>
                </tr>
              </thead>
              <tbody>
                {dateBased.table.map((row) => {
                  const mine = row.weekday === dateBased.weekday;
                  return (
                    <tr
                      key={row.weekday}
                      aria-current={mine ? "true" : undefined}
                      className={`border-t border-[#54202e]/15 ${mine ? "bg-[#54202e]/10 text-[#45232a]" : ""}`}
                    >
                      <td className="py-1 pr-3">{g("weekday", row.weekday)}</td>
                      <td className="py-1 pr-3">{n.planet(row.planet)}</td>
                      <td className="py-1">{n.stone(row.stone)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p>{r(dateBased.classicalNote)}</p>
          {dateBased.sunrise && (
            <p className="text-[#805B58]">
              {t("ratnaResult.how.sunriseOnDate", { time: dateBased.sunrise.local, zone: dateBased.sunrise.timeZone })}
            </p>
          )}
          {result.stableSigns.length > 0 && (
            <div>
              <p className="text-[#805B58]">
                {t("ratnaResult.how.background")}
              </p>
              <ul className="mt-2 flex flex-wrap gap-2 text-sm" aria-label={t("ratnaResult.how.steadyLabel")}>
                {result.stableSigns.map((s) => (
                  <li key={s.planet} className="rounded-full border border-[#54202e]/25 px-3 py-1 text-[#805B58]">
                    {t("ratnaResult.how.planetInSign", { planet: n.planet(s.planet), sign: g("rashi", s.sign) })}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {rec && (
        <>
          <p>
            {t("ratnaResult.how.ascendant", {
              sign: g("rashi", result.chart?.ascendant.sign ?? ""),
              planet: n.planet(rec.lagnaLord),
              stone: stoneLabel({ ...rec.stone, name: n.stone(rec.stone.name) }),
            })}
          </p>
          {rec.excluded.length > 0 && (
            <ul className="list-disc space-y-1 pl-5">
              {rec.excluded.map((e) => (
                <li key={e.house}>{r(e.reason)}</li>
              ))}
            </ul>
          )}
          {rec.secondary.length > 0 && (
            <ul className="list-disc space-y-1 pl-5">
              {rec.secondary.map((s) => (
                <li key={s.planet}>
                  {n.stone(s.stone.name)}: {r(s.reason)}
                </li>
              ))}
            </ul>
          )}
          {rec.analysis.dasha ? (
            <p>
              {t("ratnaResult.how.dasha", {
                nakshatra: g("nakshatra", rec.analysis.dasha.moonNakshatra),
                date: rec.analysis.dasha.asOf,
                maha: n.planet(rec.analysis.dasha.mahadasha.lord),
                mahaFrom: rec.analysis.dasha.mahadasha.start,
                mahaTo: rec.analysis.dasha.mahadasha.end,
                antar: n.planet(rec.analysis.dasha.antardasha.lord),
                antarFrom: rec.analysis.dasha.antardasha.start,
                antarTo: rec.analysis.dasha.antardasha.end,
              })}
            </p>
          ) : (
            <p>{t("ratnaResult.chart.dasha")}: {t("ratnaResult.source.none")}.</p>
          )}
        </>
      )}
      {result.chart && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-base">
            <thead className="text-[#805B58]">
              <tr>
                <th className="py-1 pr-3">{t("ratnaResult.how.planet")}</th>
                <th className="py-1 pr-3">{t("ratnaResult.how.sign")}</th>
                <th className="py-1 pr-3">{t("ratnaResult.how.degree")}</th>
                <th className="py-1 pr-3">{t("ratnaResult.how.house")}</th>
                <th className="py-1 pr-3">{t("ratnaResult.chart.nakshatra")}</th>
                <th className="py-1">{t("ratnaResult.facts.dignity")}</th>
              </tr>
            </thead>
            <tbody>
              {result.chart.planets.map((p) => (
                <tr key={p.planet} className="border-t border-[#54202e]/15">
                  <td className="py-1 pr-3">
                    {n.planet(p.planet)}
                    {p.retrograde && p.planet !== "Rahu" && p.planet !== "Ketu" ? " (R)" : ""}
                    {p.combust ? " (C)" : ""}
                  </td>
                  <td className="py-1 pr-3">{g("rashi", p.sign)}</td>
                  <td className="py-1 pr-3">{p.degree.toFixed(1)}°</td>
                  <td className="py-1 pr-3">{n.ord(ordinal(p.house))}</td>
                  <td className="py-1 pr-3">
                    {g("nakshatra", p.nakshatra)}-{p.pada}
                  </td>
                  <td className="py-1">{p.dignity === "not assessed" ? "—" : n.dignity(p.dignity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-xs text-[#805B58]">{t("ratnaResult.how.marks")}</p>
        </div>
      )}
      {rec && (
        <div>
          <h4 className="pt-1 font-semibold text-[#54202e]">{t("ratnaResult.source.none")}</h4>
          <ul className="list-disc space-y-1 pl-5">
            {rec.analysis.notCalculated.map((x) => (
              <li key={x}>{r(x)}</li>
            ))}
          </ul>
        </div>
      )}
      {wearing && (
        <>
          <p className="text-[#805B58]">{r(wearing.sunriseNote)}</p>
          <p className="text-[#805B58]">{r(wearing.customNote)}</p>
        </>
      )}
      <h4 className="pt-1 font-semibold text-[#54202e]">{t("ratnaResult.how.limitations")}</h4>
      <ul className="list-disc space-y-1 pl-5">
        {method.limitations.map((l) => (
          <li key={l}>{r(l)}</li>
        ))}
      </ul>
    </Accordion>
  );
};

const GUIDE_TERMS = ["ratna", "lagna", "graha", "dasha", "dignity"];

/** Separates calculated facts from traditional guidance, and explains the terms, before the details. */
const ReadingGuide = () => {
  const { t } = useRatnaText();
  return (
    <section className="rounded-2xl border border-[#B96F58]/50 bg-[#FFF4EC] p-4 sm:p-5" aria-label={t("ratnaResult.guide.title")} data-testid="ratna-guide">
      <h2 className="font-home-serif text-lg font-semibold text-[#54202e] sm:text-xl">{t("ratnaResult.guide.title")}</h2>
      <ul className="mt-2 space-y-1.5 text-base leading-[1.6] text-[#45232a]">
        <li><strong>{t("ratnaResult.source.calc")}:</strong> {t("ratnaResult.guide.calc")}</li>
        <li><strong>{t("ratnaResult.source.trad")}:</strong> {t("ratnaResult.guide.trad")}</li>
        <li><strong>{t("ratnaResult.guide.guidanceLabel")}:</strong> {t("ratnaResult.guide.guidance")}</li>
      </ul>
      <details className="mt-3">
        <summary className="cursor-pointer font-semibold text-[#54202e]">{t("ratnaResult.guide.terms")}</summary>
        <dl className="mt-2 grid gap-2 sm:grid-cols-2">
          {GUIDE_TERMS.map((k) => (
            <div key={k}>
              <dt className="font-semibold text-[#45232a]">{t(`ratnaResult.guide.term.${k}`)}</dt>
              <dd className="text-[15px] leading-relaxed text-[#805B58]">{t(`ratnaResult.guide.def.${k}`)}</dd>
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
};

export const ResultView = ({ result }: { result: RatnaResult }) => {
  const { t } = useRatnaText();
  return (
    <div className="space-y-5 sm:space-y-6">
      <ResultHero />
      <RatnaSummary result={result} />
      {/* SHOP TEMPORARILY HIDDEN — restore by removing this comment wrapper
<ShopSections
        compact
        stoneKey={result.primary.stone.key}
        stoneName={result.primary.stone.name}
        stoneLabel={stoneLabel(result.primary.stone)}
        planet={result.primary.planet}
      />
      */}
      <details className="ratna-card !rounded-3xl !border-[#C79A4B]/35 p-4 sm:p-6" data-testid="ratna-details">
        <summary className="cursor-pointer font-home-serif text-lg font-semibold text-[#54202e] sm:text-xl">{t("ratnaResult.details")}</summary>
        <div className="mt-4 space-y-4">
          <ReadingGuide />
          <RatnaInShort result={result} />
          <ProfilePanels result={result} />
          <Cautioned result={result} />
          <Alternatives result={result} />
          <MethodDisclosure result={result} />
        </div>
      </details>
      <AskDivyaSection feature="ratna" context={ratnaContext(result)} />
      <p role="note" data-testid="ratna-notice" className="rounded-2xl border border-[#54202e]/25 bg-[#FFF8F3] px-4 py-3 text-sm text-[#805B58]">
        {t("ratnaResult.notice")}
      </p>
    </div>
  );
};
