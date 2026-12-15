import { Link } from "react-router-dom";
import {
  BadgeCheck, CalendarDays, CircleDashed, CircleHelp, Clock, Gem, Globe2, Hand, MapPin, Moon, Orbit, ScrollText, Sparkles, Star, Sunrise,
} from "lucide-react";
import GemStage from "./GemStage";
import Accordion from "./Accordion";
import { StoneName } from "./RatnaCard";
import { stoneLabel } from "./ratnaCatalog";
import { formatLocalInstant, formatLongDate, ordinal } from "./format";
import { useRatnaText } from "./ratnaText";
import { rashiWithVedic } from "@/lib/rashiNames";
import type { RatnaResult } from "./types";

// The readable part of a Ratna result. Everything here is read from the calculated result: what was calculated from the chart is
// badged apart from what tradition says about it. Panchang tables, the method write-up and alternatives live in the details section.

type Source = "calc" | "trad" | "unsure" | "none";

const SOURCE: Record<Source, { icon: typeof BadgeCheck; chip: string; box: string }> = {
  calc: { icon: BadgeCheck, chip: "bg-[#2F6B3A] text-white", box: "border-[#2F6B3A]/30 bg-[#F2F7EF]" },
  trad: { icon: ScrollText, chip: "bg-[#8A6420] text-white", box: "border-[#C79A4B]/45 bg-[#FBF4E4]" },
  unsure: { icon: CircleHelp, chip: "bg-[#F6D9A8] text-[#5A3A08]", box: "border-[#D9962F]/45 bg-[#FFF6E8]" },
  none: { icon: CircleDashed, chip: "bg-[#54202e] text-[#FCEAE1]", box: "border-[#54202e]/25 bg-[#FBEFF1]" },
};

const SourceBadge = ({ source }: { source: Source }) => {
  const { t } = useRatnaText();
  const { icon: Icon, chip } = SOURCE[source];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${chip}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
      {t(`ratnaResult.source.${source}`)}
    </span>
  );
};

const CARD = "min-w-0 rounded-3xl border border-[#C79A4B]/35 bg-[#FFFAF6] p-4 shadow-[0_10px_34px_rgba(84,32,46,0.07)] sm:p-6";

const Card = ({ title, icon: Icon, testId, children }: { title: string; icon: typeof BadgeCheck; testId: string; children: React.ReactNode }) => (
  <section className={CARD} data-testid={testId} aria-label={title}>
    <h2 className="flex items-center gap-3 font-home-serif text-xl font-semibold leading-snug text-[#54202e] sm:text-2xl">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#C79A4B]/50 bg-[#FCEAE1]" aria-hidden>
        <Icon className="h-5 w-5 text-[#9C2F57]" />
      </span>
      <span className="min-w-0 break-words">{title}</span>
    </h2>
    <div className="mt-4 text-base leading-relaxed text-[#45232a]">{children}</div>
  </section>
);

const Tile = ({ label, icon: Icon, children }: { label: string; icon?: typeof BadgeCheck; children: React.ReactNode }) => (
  <li className="min-w-0 rounded-2xl border border-[#54202e]/15 bg-white/70 p-3">
    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#805B58]">
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-[#B8862F]" aria-hidden />}
      <span className="min-w-0 break-words">{label}</span>
    </p>
    <div className="mt-1 break-words text-base leading-snug text-[#3A1C24] sm:text-lg">{children}</div>
  </li>
);

const Chip = ({ label, value }: { label: string; value: string }) => (
  <li className="min-w-0 rounded-full border border-[#C79A4B]/45 bg-white/75 px-3.5 py-1.5 text-sm text-[#45232a]">
    {label}: <strong className="text-[#54202e]">{value}</strong>
  </li>
);

/* ---------------------------------------------------------------- hero */

const GemHero = ({ result }: { result: RatnaResult }) => {
  const { t, n } = useRatnaText();
  const { primary, dateBased } = result;
  const stone = primary.stone;
  const w = result.wearing;
  const summary = t(dateBased ? "ratna.short.summaryWeekday" : "ratna.short.summary", {
    stone: n.stone(stone.name), planet: n.planet(primary.planet), weekday: dateBased ? n.day(dateBased.weekday) : "",
  });
  return (
    <section
      className="ratna-card ratna-gem-card !rounded-3xl !border-[#C79A4B]/60 p-4 shadow-[0_18px_50px_rgba(84,32,46,0.12)] sm:p-7 lg:p-10"
      data-testid="ratna-recommended"
      aria-labelledby="ratna-primary-h"
      style={{ background: "linear-gradient(135deg,#FFF8F1 0%,#FDEBEA 55%,#FBF1DF 100%)" }}
    >
      <div className="grid items-center gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-10">
        <div className="relative min-w-0">
          {/* a soft light in the stone's own colour, as supplied with the result */}
          <div className="absolute inset-4 rounded-full opacity-25 blur-3xl" style={{ background: stone.colour }} aria-hidden />
          <div className="relative">
            <GemStage stone={stone} />
          </div>
        </div>
        <div className="min-w-0 text-center md:text-left">
          <p className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#9C2F57] sm:text-sm md:justify-start">
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden />
            {t("ratnaResult.recommended")}
          </p>
          <StoneName stone={stone} shownName={n.stone(stone.name)} as="h2" testId="recommended-stone"
            className="mt-2 break-words font-home-serif text-3xl font-semibold leading-tight text-[#54202e] sm:text-5xl"
            hindiClassName="mt-1 text-xl text-[#8A6420] sm:text-2xl" />
          <span id="ratna-primary-h" className="sr-only">{stoneLabel({ ...stone, name: n.stone(stone.name) })}</span>
          <ul className="mt-4 flex flex-wrap justify-center gap-2 md:justify-start">
            <Chip label={t("ratnaResult.planet")} value={n.planet(primary.planet)} />
            {w && <Chip label={t("ratnaResult.weekday")} value={n.day(w.weekday)} />}
          </ul>
          <div className="mt-4 rounded-2xl border border-[#54202e]/10 bg-white/70 p-4 text-left text-base leading-relaxed text-[#45232a] sm:text-lg">
            {summary}
          </div>
          <div className="mt-3 rounded-2xl border border-[#C79A4B]/45 bg-[#FBF4E4] p-3 text-left text-sm text-[#45232a]" data-testid="ratna-basis">
            <div className="flex flex-wrap items-center gap-2">
              <SourceBadge source="trad" />
              <strong className="min-w-0 break-words">{t("ratnaResult.ruleBased")}</strong>
            </div>
            <div className="mt-1 text-[#6B4A45]">{t(dateBased ? "ratnaResult.basisWeekday" : "ratnaResult.basisLagna")}</div>
          </div>
          {dateBased && (
            <p className="mt-3 rounded-2xl border border-[#D9962F]/50 bg-[#FFF6E8] p-3 text-left text-sm text-[#45232a]" data-testid="ratna-weekday-banner">
              <strong>{t("ratnaResult.weekdayOnly")}</strong> {t("ratnaResult.weekdayWhy", { day: n.day(dateBased.weekday), planet: n.planet(dateBased.weekdayLord) })}{" "}
              <Link to="/ratna-jyotish" className="font-semibold text-[#54202e] underline">{t("ratnaResult.useBirthTime")}</Link>
            </p>
          )}
        </div>
      </div>
    </section>
  );
};

/* ---------------------------------------------------------------- why */

const Column = ({ source, heading, children }: { source: Source; heading: string; children: React.ReactNode }) => (
  <div className={`min-w-0 rounded-2xl border p-3 sm:p-4 ${SOURCE[source].box}`}>
    <div className="flex flex-wrap items-center gap-2">
      <SourceBadge source={source} />
      <h3 className="min-w-0 break-words font-home-serif text-lg font-semibold text-[#54202e]">{heading}</h3>
    </div>
    <div className="mt-3 space-y-2">{children}</div>
  </div>
);

const Why = ({ result }: { result: RatnaResult }) => {
  const { t, r, lang } = useRatnaText();
  const { primary, method, dateBased, explanation } = result;
  const analysis = result.recommendation?.analysis;
  const reasons = analysis?.primary.reasons ?? [];
  // The engine writes the rule first, then the planet's real placement, its house-lordship reading, and then its company.
  const isCalculated = (text: string, i: number) => i === 1 || (i > 2 && /(shares|receives)/.test(text));
  const calculated = reasons.filter(isCalculated);
  const traditional = analysis ? reasons.filter((x, i) => !isCalculated(x, i)) : dateBased ? [dateBased.rule] : [];

  return (
    <Card title={t("ratnaResult.why.title")} icon={Gem} testId="ratna-why">
      <p className="mb-3 text-sm text-[#805B58]" data-testid="method-label">{t("ratnaResult.method", { name: r(method.name) })}</p>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Column source="calc" heading={t("ratnaResult.why.facts")}>
          <ul className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2">
            {primary.factors.map((f) => <Tile key={f.label} label={r(f.label)}>{r(f.value)}</Tile>)}
          </ul>
          {calculated.map((x) => <div key={x} className="rounded-xl border border-[#54202e]/15 bg-white/70 px-3 py-2">{r(x)}</div>)}
        </Column>
        <Column source="trad" heading={t("ratnaResult.why.rules")}>
          <ol className="space-y-2">
            {traditional.map((x, i) => (
              <li key={x} className="flex gap-3 rounded-xl border border-[#54202e]/15 bg-white/70 px-3 py-2">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#54202e] text-xs text-[#FCEAE1]" aria-hidden>{i + 1}</span>
                <span className="min-w-0 break-words">{r(x)}</span>
              </li>
            ))}
          </ol>
          <div className="rounded-xl border border-[#54202e]/15 bg-white/70 px-3 py-2 font-medium">{r(primary.summary)}</div>
        </Column>
      </div>
      <div className="mt-4">
        <Accordion title={t("ratnaResult.why.full")}>
          {lang !== "en" && <p className="text-sm text-[#805B58]">{t("ratnaResult.why.englishOnly")}</p>}
          <p className="whitespace-pre-line text-[#45232a]" lang="en">{explanation.text}</p>
          <p className="text-xs text-[#805B58]">{t(explanation.source === "ai" ? "ratnaResult.why.sourceAi" : "ratnaResult.why.sourceRules")}</p>
        </Accordion>
      </div>
    </Card>
  );
};

/* ---------------------------------------------------------------- chart */

const Chart = ({ result }: { result: RatnaResult }) => {
  const { t, g, r, n, lang } = useRatnaText();
  const { birth, panchang, chart, primary } = result;
  const analysis = result.recommendation?.analysis;
  const moonStable = result.stableSigns.find((s) => s.planet === "Moon");
  const needsTime = <span className="text-[#805B58]">{t("ratnaResult.chart.needsTime")}</span>;
  return (
    <Card title={t("ratnaResult.chart.title")} icon={Orbit} testId="ratna-birth">
      <ul aria-label={t("ratnaResult.chart.used")} className="grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2 lg:grid-cols-4">
        <Tile label={t("ratnaResult.chart.date")} icon={CalendarDays}>{formatLongDate(birth.dateOfBirth, lang)}</Tile>
        <Tile label={t("ratnaResult.chart.time")} icon={Clock}>{birth.timeOfBirth ?? t("ratnaResult.chart.notProvided")}</Tile>
        <Tile label={t("ratnaResult.chart.place")} icon={MapPin}>{birth.place}</Tile>
        <Tile label={t("ratnaResult.chart.timeZone")} icon={Globe2}>{birth.timeZone}</Tile>
        <Tile label={t("ratnaResult.chart.lagna")} icon={Sunrise}>
          {analysis ? <>{rashiWithVedic(analysis.lagna.sign)} · {analysis.lagna.degree}°</> : needsTime}
        </Tile>
        <Tile label={t("ratnaResult.chart.rashi")} icon={Moon}>
          {analysis ? rashiWithVedic(analysis.moon.sign) : moonStable ? rashiWithVedic(moonStable.sign) : needsTime}
        </Tile>
        <Tile label={t("ratnaResult.chart.nakshatra")} icon={Star}>
          {analysis ? <>{g("nakshatra", analysis.moon.nakshatra)}, {t("ratnaText.pada", { n: analysis.moon.pada })}</> : needsTime}
        </Tile>
        <Tile label={t("ratnaResult.chart.dasha")} icon={Orbit}>
          {analysis?.dasha ? `${n.planet(analysis.dasha.mahadasha.lord)} / ${n.planet(analysis.dasha.antardasha.lord)}` : needsTime}
        </Tile>
      </ul>

      {panchang && (
        <div className="mt-5">
          <h3 className="font-home-serif text-lg font-semibold text-[#54202e]">{t("ratnaResult.chart.panchang")}</h3>
          {!analysis && <p className="mt-1 text-sm text-[#805B58]">{t("ratnaResult.chart.atSunrise")}</p>}
          <ul className="mt-2 grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2 lg:grid-cols-4">
            <Tile label={t("ratnaResult.panchang.tithi")}>{g("paksha", panchang.paksha === "shukla" ? "Shukla" : "Krishna")} {g("tithi", panchang.tithi.name)}</Tile>
            <Tile label={t("ratnaResult.panchang.nakshatra")}>{g("nakshatra", panchang.nakshatra.name)}</Tile>
            <Tile label={t("ratnaResult.panchang.yoga")}>{g("yoga", panchang.yoga)}</Tile>
            <Tile label={t("ratnaResult.panchang.weekday")}>{g("weekday", panchang.vara.name)}</Tile>
          </ul>
        </div>
      )}

      {chart ? (
        <div className="mt-5" data-testid="ratna-planets">
          <h3 className="font-home-serif text-lg font-semibold text-[#54202e]">{t("ratnaResult.chart.planets")}</h3>
          <p className="mt-1 text-sm text-[#805B58]">{t("ratnaResult.chart.planetsHint", { planet: n.planet(primary.planet) })}</p>
          <ul className="mt-2 grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {chart.planets.map((p) => {
              const mine = p.planet === primary.planet;
              const marks = [p.retrograde && p.planet !== "Rahu" && p.planet !== "Ketu" ? t("ratnaResult.retrograde") : "", p.combust ? t("ratnaResult.combust") : ""].filter(Boolean);
              return (
                <li key={p.planet} className={`min-w-0 rounded-2xl border p-3 ${mine ? "border-[#B8862F] bg-[#FBF1DF] shadow-[0_6px_18px_rgba(184,134,47,0.18)]" : "border-[#54202e]/15 bg-white/70"}`}>
                  <p className="break-words font-home-serif text-lg font-semibold text-[#54202e]">{n.planet(p.planet)}</p>
                  <p className="break-words text-sm text-[#3A1C24]">{g("rashi", p.sign)} {p.degree.toFixed(1)}°</p>
                  <p className="break-words text-sm text-[#805B58]">{t("ratnaText.house", { house: n.ord(ordinal(p.house)) })}</p>
                  <p className="break-words text-sm text-[#805B58]">{g("nakshatra", p.nakshatra)}, {t("ratnaText.pada", { n: p.pada })}</p>
                  {p.dignity !== "not assessed" && <p className="break-words text-sm text-[#805B58]">{n.dignity(p.dignity)}</p>}
                  {marks.length > 0 && <p className="break-words text-xs font-semibold text-[#8A4B12]">{marks.join(" · ")}</p>}
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="mt-4 text-sm text-[#805B58]">{t("ratnaResult.chart.noPlanets")}</p>
      )}
      {result.notice && <p className="mt-3 text-sm text-[#805B58]">{r(result.notice)}</p>}
    </Card>
  );
};

/* ---------------------------------------------------------------- accuracy */

const NOT_WITHOUT_TIME = ["lagna", "houses", "moonDasha"];

const Box = ({ source, testId, children }: { source: Source; testId?: string; children: React.ReactNode }) => (
  <li className={`min-w-0 rounded-2xl border p-4 ${SOURCE[source].box}`} data-testid={testId}>
    <SourceBadge source={source} />
    <div className="mt-2 break-words text-[15.5px]">{children}</div>
  </li>
);

const Accuracy = ({ result }: { result: RatnaResult }) => {
  const { t, r } = useRatnaText();
  const { dateBased, panchang } = result;
  const analysis = result.recommendation?.analysis;
  const uncertain = [
    ...(panchang?.uncertain ? panchang.uncertainties.map(r) : []),
    ...(analysis?.ascendantNearBoundary ? analysis.primary.cautions.filter((c) => c.includes("sign boundary")).map(r) : []),
    ...(result.notice ? [r(result.notice)] : []),
  ];
  const missing = dateBased ? NOT_WITHOUT_TIME.map((k) => t(`ratnaResult.accuracy.missing.${k}`)) : (analysis?.notCalculated ?? []).map(r);

  return (
    <Card title={t("ratnaResult.accuracy.title")} icon={BadgeCheck} testId="ratna-accuracy">
      <ul className="grid gap-3 min-[640px]:grid-cols-2 xl:grid-cols-4">
        <Box source="calc">{t(analysis ? "ratnaResult.accuracy.calcChart" : "ratnaResult.accuracy.calcDate")}</Box>
        <Box source="trad">{t("ratnaResult.accuracy.trad")}</Box>
        <Box source="unsure" testId={uncertain.length ? "ratna-uncertain" : undefined}>
          {uncertain.length ? (
            <ul className="space-y-1">{uncertain.map((u) => <li key={u}>{u}</li>)}</ul>
          ) : (
            t("ratnaResult.accuracy.noneUncertain")
          )}
        </Box>
        <Box source="none" testId={missing.length ? "ratna-missing" : undefined}>
          {dateBased && <div className="mb-1">{t("ratnaResult.accuracy.needTime")}</div>}
          {missing.length ? <ul className="list-disc space-y-1 pl-4">{missing.map((m) => <li key={m}>{m}</li>)}</ul> : t("ratnaResult.accuracy.noneMissing")}
        </Box>
      </ul>
      <p className="mt-3 text-sm text-[#805B58]">{t("ratnaResult.accuracy.noPercent")}</p>
    </Card>
  );
};

/* ---------------------------------------------------------------- significance and wearing */

const Significance = ({ result }: { result: RatnaResult }) => {
  const { t, r, n } = useRatnaText();
  const stone = result.primary.stone;
  return (
    <Card title={t("ratnaResult.significance.title")} icon={ScrollText} testId="ratna-significance">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SourceBadge source="trad" />
        <span className="text-sm text-[#805B58]">{t("ratnaResult.planet")}: <strong>{n.planet(result.primary.planet)}</strong></span>
      </div>
      <ul className="space-y-2">
        {stone.significance.map((s) => <li key={s} className="rounded-2xl border border-[#C79A4B]/40 bg-[#FBF4E4] px-3.5 py-2.5">{r(s)}</li>)}
      </ul>
      <ul className="mt-3 grid gap-2.5">
        {stone.themes.slice(0, 3).map((theme) => (
          <li key={theme.label} className="rounded-2xl border border-[#54202e]/15 bg-white/70 px-3.5 py-2.5">
            <h3 className="font-semibold text-[#54202e]">{r(theme.label)}</h3>
            <p className="text-[15.5px] text-[#805B58]">{r(theme.note)}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-[#805B58]">{t("ratnaResult.significance.belief")}</p>
    </Card>
  );
};

const Wearing = ({ result }: { result: RatnaResult }) => {
  const { t, r, n, lang } = useRatnaText();
  const w = result.wearing;
  const cautions = result.recommendation?.analysis.primary.cautions ?? [];
  if (!w) return null;
  return (
    <Card title={t("ratnaResult.wearing.title")} icon={Hand} testId="ratna-wearing">
      <p className="mb-3 text-sm text-[#805B58]">{t("ratnaResult.wearing.intro")}</p>
      <ul className="grid grid-cols-1 gap-2.5 min-[480px]:grid-cols-2">
        <Tile label={t("ratnaResult.weekday")} icon={CalendarDays}>{n.day(w.weekday)}</Tile>
        <Tile label={t("ratnaResult.wearing.metal")} icon={Gem}>{r(w.metal)}</Tile>
        <Tile label={t("ratnaResult.wearing.finger")} icon={Hand}>{r(w.finger)}</Tile>
        {w.sunrise && (
          <Tile label={t("ratnaResult.wearing.nextSunrise", { day: n.day(w.weekday) })} icon={Sunrise}>
            <strong>{formatLocalInstant(w.sunrise.iso, w.sunrise.timeZone, w.sunrise.local, lang)}</strong>
            <span className="mt-1 block text-sm text-[#805B58]">{r(w.sunrise.locationLabel)} · {w.sunrise.timeZone}</span>
          </Tile>
        )}
      </ul>
      {w.weight && (
        <div className="mt-3 rounded-2xl border border-[#54202e]/15 bg-white/70 p-3.5 text-[15.5px]" data-testid="ratna-weight-guidance">
          <strong>{t("ratnaResult.wearing.weight", { weight: w.weight.weightKg })}</strong> {r(w.weight.text)}{" "}
          <span className="text-[#805B58]">{r(w.weight.disclaimer)}</span>
        </div>
      )}
      {cautions.length > 0 && (
        <div className="mt-3 rounded-2xl border border-[#D9962F]/50 bg-[#FFF6E8] p-3.5 text-[15.5px]" data-testid="ratna-cautions">
          <p className="font-semibold text-[#54202e]">{t("ratnaResult.wearing.precautions")}</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">{cautions.map((c) => <li key={c}>{r(c)}</li>)}</ul>
          <p className="mt-2 text-sm font-medium text-[#805B58]">{t("ratnaResult.wearing.consult")}</p>
        </div>
      )}
      {cautions.length === 0 && <p className="mt-3 text-sm font-medium text-[#805B58]">{t("ratnaResult.wearing.consult")}</p>}
    </Card>
  );
};

export const RatnaSummary = ({ result }: { result: RatnaResult }) => (
  <div className="space-y-5 sm:space-y-6" data-testid="ratna-summary">
    <GemHero result={result} />
    <Why result={result} />
    <Chart result={result} />
    <Accuracy result={result} />
    <div className="grid items-start gap-5 sm:gap-6 lg:grid-cols-2">
      <Significance result={result} />
      <Wearing result={result} />
    </div>
  </div>
);

export default RatnaSummary;
