import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import AskDivyaSection from "@/features/guru/AskDivyaSection";
import { kundaliContext } from "@/features/guru/contexts";
import ResultsHero from "./ResultsHero";
import ZoneA_Chart from "./ZoneA_Chart";
import ZoneB_Profile from "./ZoneB_Profile";
import ZoneDivider from "./ZoneDivider";
import VimshottariDasha from "@/features/dasha/VimshottariDasha";
import { injectResultsCss } from "./results.css";
import type { ChartData } from "./types";

export interface KundaliResultsProps {
  data: ChartData;
  onReset: () => void;
}

/**
 * Orchestrates the Janam Kundali results view into three clearly labelled zones:
 * Zone A ("Your Chart": calculated Vedic placements & AI reading),
 * Zone B ("Your Profile": general sign/life-path guidance & growth guide),
 * Zone C ("Go deeper": disclaimer, Ask Divya chat, reset).
 */
export default function KundaliResults({ data, onReset }: KundaliResultsProps) {
  const { t } = useTranslation();
  const { name, zodiac, lifePath, dob, time, place, kundali } = data;

  useEffect(() => {
    injectResultsCss();
  }, []);

  return (
    <div
      data-testid="bc-results"
      style={{
        maxWidth: 1100,
        margin: "0 auto",
        padding: "20px 20px 100px",
        color: "#45232a",
        fontFamily: "'DM Sans',sans-serif",
      }}
    >
      <ResultsHero
        name={name}
        zodiac={zodiac}
        lifePath={lifePath}
        dob={dob}
        time={time}
        place={place}
        kundali={kundali}
      />

      <ZoneA_Chart kundali={kundali} />

      {kundali && <VimshottariDasha data={data} />}

      <ZoneB_Profile
        name={name}
        zodiac={zodiac}
        lifePath={lifePath}
        dob={dob}
        kundali={kundali}
      />

      <section
        aria-label={t("kundali.results.zoneC.label", { defaultValue: "Go deeper" })}
        data-testid="zone-deeper"
      >
        <ZoneDivider
          label={t("kundali.results.zoneC.label", { defaultValue: "Go deeper" })}
        />
        <p
          style={{
            maxWidth: 640,
            margin: "0 auto 28px",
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
        <button
          type="button"
          onClick={onReset}
          style={{
            display: "block",
            margin: "28px auto 0",
            padding: "14px 40px",
            background: "transparent",
            border: "1px solid rgba(84, 32, 46,0.28)",
            borderRadius: 50,
            color: "#805B58",
            fontSize: 13,
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            cursor: "pointer",
          }}
        >
          {t("birthChart.results.newProfile")}
        </button>
      </section>
    </div>
  );
}
