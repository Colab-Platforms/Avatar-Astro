import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import AskDivyaSection from "@/features/guru/AskDivyaSection";
import { kundaliContext } from "@/features/guru/contexts";
import KundaliGuide from "../KundaliGuide";
import KundaliSummary from "../KundaliSummary";
import KundaliAiReading from "../KundaliAiReading";
import { AtAGlance, ChartsSection, GrahaTable, KundaliTimeNotice, PanchangSection } from "../KundaliPanels";
import ResultsHero from "./ResultsHero";
import GrahaEffects from "./GrahaEffects";
import ZoneB_Profile from "./ZoneB_Profile";
import VimshottariDasha from "@/features/dasha/VimshottariDasha";
import { injectResultsCss } from "./results.css";
import type { ChartData } from "./types";

export interface KundaliResultsProps {
  data: ChartData;
  onReset: () => void;
}

/**
 * The Janam Kundali results view. Order (chart-first): hero → charts →
 * at-a-glance → graha→house breakdown → plain-words guide → AI reading →
 * chart-in-short → profile → technical details → go deeper. Purely a
 * presentational re-skin and re-order: every calculation and interaction is
 * unchanged.
 */
export default function KundaliResults({ data, onReset }: KundaliResultsProps) {
  const { t } = useTranslation();
  const { name, zodiac, lifePath, dob, time, place, kundali } = data;

  useEffect(() => {
    injectResultsCss();
  }, []);

  return (
    <div data-testid="bc-results" className="bc">
      <ResultsHero name={name} zodiac={zodiac} lifePath={lifePath} dob={dob} time={time} place={place} kundali={kundali} />

      {kundali && (
        <>
          <KundaliTimeNotice k={kundali} />
          <ChartsSection k={kundali} />
          <AtAGlance k={kundali} />
          <GrahaEffects k={kundali} />
          <KundaliGuide k={kundali} />
          <KundaliAiReading k={kundali} />
          <KundaliSummary k={kundali} />
        </>
      )}

      {kundali && <VimshottariDasha data={data} />}

      <ZoneB_Profile name={name} zodiac={zodiac} lifePath={lifePath} dob={dob} kundali={kundali} />

      {kundali && (
        <section className="bc-card" data-testid="zone-technical" aria-label={t("kundali.results.sections.technical", { defaultValue: "Technical details" })}>
          <h2 className="bc-title">{t("kundali.results.sections.technical", { defaultValue: "Technical details" })}</h2>
          <p className="bc-sub">{t("kundali.results.sections.technicalCaption", { defaultValue: "Panchang & full graha positions, calculated for your birth moment." })}</p>
          <p className="mb-4 text-sm text-[#805B58]">{t("birthChart.calculation.method")}</p>
          <PanchangSection k={kundali} />
          <hr className="bc-divh" />
          <GrahaTable k={kundali} />
        </section>
      )}

      <section className="bc-card" aria-label={t("kundali.results.sections.deeper", { defaultValue: "Go deeper" })} data-testid="zone-deeper">
        <h2 className="bc-title">{t("kundali.results.sections.deeper", { defaultValue: "Go deeper" })}</h2>
        <p
          style={{
            maxWidth: 640,
            margin: "4px auto 20px",
            textAlign: "center",
            fontSize: 14,
            lineHeight: 1.7,
            fontStyle: "italic",
            color: "#805B58",
          }}
        >
          {t("birthChart.results.disclaimer")}
        </p>
        {kundali && (
          <AskDivyaSection
            feature="birthChart"
            context={kundaliContext(kundali) + `\nLife Path number: ${lifePath}.`}
          />
        )}
        <button type="button" onClick={onReset} className="bc-btn-ghost" style={{ display: "block", margin: "24px auto 0" }}>
          {t("birthChart.results.newProfile")}
        </button>
      </section>
    </div>
  );
}
