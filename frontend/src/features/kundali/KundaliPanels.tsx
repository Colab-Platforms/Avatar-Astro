import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type { KundaliResult, LuminaryResult } from "./types";
import { D1Chart, D9Chart } from "./BirthChartDiagram";
import { useGlossary } from "@/i18n/glossary";
import { rashiName, rashiVedic } from "./kundaliInsights";
import { rashiWithVedic } from "@/lib/rashiNames";
import { tb } from "./backendText";

type Gloss = ReturnType<typeof useGlossary>["g"];

const rashiLine = (l: LuminaryResult, whenUncertain: string, g: Gloss, t: TFunction): ReactNode =>
  l.rashi ? (
    <>
      {rashiName(l.rashi)} ({rashiVedic(l.rashi)})
    </>
  ) : (
    <span>
      {l.candidates.map((c) => rashiWithVedic(c.sign || c.name)).join(t("kundali.panels.or"))}
      <span className="block text-sm text-[#805B58]">{whenUncertain}</span>
    </span>
  );

const nak = (l: LuminaryResult, g: Gloss, t: TFunction): string =>
  l.nakshatra
    ? l.nakshatra.pada
      ? t("kundali.panels.nakshatraPada", { nakshatra: g("nakshatra", l.nakshatra.name), pada: l.nakshatra.pada })
      : g("nakshatra", l.nakshatra.name)
    : t("kundali.panels.needsBirthTime");

/** A single "at a glance" column in the hairline-divided strip. */
const SnapItem = ({ label, children, testId }: { label: string; children: ReactNode; testId?: string }) => (
  <div data-testid={testId}>
    <div className="k">{label}</div>
    <div className="v">{children}</div>
  </div>
);

/** The unknown-birth-time notice, shown once near the top of the results. */
export const KundaliTimeNotice = ({ k }: { k: KundaliResult }) => {
  const { t } = useTranslation();
  if (k.timeKnown) return null;
  return (
    <p className="rounded-xl border border-[#54202e]/20 bg-[#FCEAE1]/70 p-3 text-sm text-[#805B58]" data-testid="kundali-time-notice">
      {t("kundali.panels.timeNotice")}
    </p>
  );
};

/** "At a glance": Surya/Chandra Rashi, Janma Nakshatra and Lagna as a divided strip. */
export const AtAGlance = ({ k }: { k: KundaliResult }) => {
  const { t } = useTranslation();
  const { g } = useGlossary();
  return (
    <div className="bc-card" data-testid="kundali-rashi">
      <h2 className="bc-title">{t("kundali.results.sections.glance", { defaultValue: "At a glance" })}</h2>
      <p className="bc-sub">{t("kundali.panels.rashi.siderealNote")}</p>
      <div className="bc-snap">
        <SnapItem label={t("kundali.panels.rashi.lagna")} testId="lagna">
          {k.lagna ? (
            <>
              {rashiName(k.lagna.rashi)} ({rashiVedic(k.lagna.rashi)})
              <span className="vv block">
                {k.lagna.degreeInSign}° · {t("kundali.panels.nakshatraPada", { nakshatra: g("nakshatra", k.lagna.nakshatra.name), pada: k.lagna.nakshatra.pada })}
              </span>
            </>
          ) : (
            t("kundali.panels.rashi.lagnaNotCalculated")
          )}
        </SnapItem>
        <SnapItem label={t("kundali.panels.rashi.chandra")} testId="chandra-rashi">
          {rashiLine(k.moon, t("kundali.panels.rashi.moonChanges"), g, t)}
        </SnapItem>
        <SnapItem label={t("kundali.panels.rashi.surya")} testId="surya-rashi">
          {rashiLine(k.sun, t("kundali.panels.rashi.sunChanges"), g, t)}
        </SnapItem>
        <SnapItem label={t("kundali.panels.rashi.janmaNakshatra")} testId="janma-nakshatra">
          {nak(k.moon, g, t)}
          {k.moon.nakshatra && <span className="vv block">{t("kundali.panels.rashi.ruledBy", { lord: g("planet", k.moon.nakshatra.lord) })}</span>}
        </SnapItem>
      </div>
    </div>
  );
};

/** The D1 & D9 interactive charts, with their note. */
export const ChartsSection = ({ k }: { k: KundaliResult }) => {
  const { t } = useTranslation();
  if (!(k.planets && k.lagna)) return null;
  return (
    <div className="bc-card" data-testid="kundali-charts">
      <h2 className="bc-title">{t("kundali.results.sections.charts", { defaultValue: "Your charts" })}</h2>
      <p className="bc-sub">{t("kundali.results.sections.chartsCaption", { defaultValue: "Calculated from your birth date, time & place — sidereal (Lahiri), whole-sign houses." })}</p>
      <div className="bc-charts">
        <D1Chart k={k} />
        <D9Chart k={k} />
      </div>
      <div className="bc-key">
        <span><i style={{ background: "#2f7d4f" }} />{t("birthChart.diagram.keyExalted", { defaultValue: "Exalted" })}</span>
        <span><i style={{ background: "#a3472b" }} />{t("birthChart.diagram.keyDebilitated", { defaultValue: "Debilitated" })}</span>
        <span><i style={{ background: "#45232a" }} />{t("birthChart.diagram.keyNormal", { defaultValue: "Normal" })}</span>
      </div>
      <p className="bc-sub" style={{ margin: "14px 0 0", textAlign: "center" }}>{t("kundali.panels.charts.note")}</p>
    </div>
  );
};

/** Panchang detail as a label/value grid (no mini-boxes). */
export const PanchangSection = ({ k }: { k: KundaliResult }) => {
  const { t } = useTranslation();
  const { g } = useGlossary();
  const p = k.panchang;
  return (
    <div data-testid="kundali-panchang">
      <h3 className="mb-2 font-home-serif text-base font-semibold text-[#54202e]">{t("kundali.panels.panchang.title")}</h3>
      <div className="bc-pgrid">
        <div><div className="k">{t("kundali.panels.panchang.vikramSamvat")}</div><div className="v">{p.vikramSamvat}</div></div>
        <div><div className="k">{t("kundali.panels.panchang.masa")}</div><div className="v">{p.masa.adhika ? t("kundali.panels.panchang.adhika") : ""}{g("masa", p.masa.name)} ({p.masa.hindi})</div></div>
        <div><div className="k">{t("kundali.panels.panchang.paksha")}</div><div className="v">{p.paksha === "shukla" ? t("kundali.panels.panchang.shukla") : t("kundali.panels.panchang.krishna")}</div></div>
        <div><div className="k">{t("kundali.panels.panchang.tithi")}</div><div className="v">{g("tithi", p.tithi.name)} ({p.tithi.hindi})</div></div>
        <div><div className="k">{t("kundali.panels.panchang.nakshatra")}</div><div className="v">{t("kundali.panels.nakshatraPada", { nakshatra: g("nakshatra", p.nakshatra.name), pada: p.nakshatra.pada })}</div></div>
        <div><div className="k">{t("kundali.panels.panchang.yoga")}</div><div className="v">{g("yoga", p.yoga)}</div></div>
        <div><div className="k">{t("kundali.panels.panchang.karana")}</div><div className="v">{g("karana", p.karana)}</div></div>
        <div><div className="k">{t("kundali.panels.panchang.vara")}</div><div className="v">{g("weekday", p.vara.name)}</div></div>
      </div>
      <p className="text-sm text-[#805B58]">
        {t("kundali.panels.panchang.tithiRan", { start: p.tithi.startLocal, end: p.tithi.endLocal })}
        {p.uncertain ? t("kundali.panels.panchang.dependOnTime") : ""}
      </p>
      {p.uncertain && (
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-[#45232a]" data-testid="kundali-panchang-uncertain">
          {p.uncertainties.map((u) => (
            <li key={u}>{tb(t, g, u)}</li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** Full graha table (+ dasha summary line). */
export const GrahaTable = ({ k }: { k: KundaliResult }) => {
  const { t } = useTranslation();
  const { g } = useGlossary();
  if (!k.planets) return null;
  return (
    <div data-testid="kundali-planets" className="mt-4">
      <h3 className="mb-2 font-home-serif text-base font-semibold text-[#54202e]">{t("kundali.panels.grahas.title")}</h3>
      <div className="overflow-x-auto">
        <table className="bc-gt min-w-[420px]">
          <thead>
            <tr>
              <th>{t("kundali.panels.grahas.graha")}</th>
              <th>{t("kundali.panels.grahas.rashiColumn")}</th>
              <th>{t("kundali.panels.grahas.house")}</th>
              <th>{t("kundali.panels.grahas.nakshatra")}</th>
            </tr>
          </thead>
          <tbody>
            {k.planets.map((pl) => (
              <tr key={pl.planet}>
                <td>{g("planet", pl.planet)}</td>
                <td>{rashiName(pl.rashi)} {pl.degreeInSign}°</td>
                <td>{pl.house}</td>
                <td>{g("nakshatra", pl.nakshatra)}, {pl.pada}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {k.dasha && (
        <p className="mt-3 text-[#805B58]">
          <Trans
            i18nKey="kundali.panels.grahas.dasha"
            values={{ asOf: k.dasha.asOf, mahadasha: g("planet", k.dasha.mahadasha.lord), antardasha: g("planet", k.dasha.antardasha.lord), nakshatra: g("nakshatra", k.dasha.moonNakshatra) }}
            components={{ b: <strong /> }}
          />
        </p>
      )}
    </div>
  );
};

/**
 * Composes every Vedic panel in one block (time notice, Panchang, Rashi, D1/D9 charts, grahas).
 * The redesigned results view places AtAGlance / ChartsSection / PanchangSection / GrahaTable
 * separately; this composer keeps a single-mount rendering of all of them for direct use/tests.
 */
export const KundaliPanels = ({ k }: { k: KundaliResult }) => (
  <div className="space-y-4" data-testid="kundali-panels">
    <KundaliTimeNotice k={k} />
    <div className="bc-card"><PanchangSection k={k} /></div>
    <AtAGlance k={k} />
    <ChartsSection k={k} />
    <div className="bc-card"><GrahaTable k={k} /></div>
  </div>
);

export default KundaliPanels;
