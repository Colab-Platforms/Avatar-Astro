import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import KundaliSummary from "../KundaliSummary";
import KundaliGuide from "../KundaliGuide";
import KundaliPanels from "../KundaliPanels";
import KundaliAiReading from "../KundaliAiReading";
import type { KundaliResult } from "../types";
import ZoneDivider from "./ZoneDivider";

export interface ZoneAChartProps {
  kundali: KundaliResult | null;
}

const chartHeadingStyle: CSSProperties = {
  fontFamily: "'DM Sans', system-ui, sans-serif",
  fontSize: "clamp(20px, 3.2vw, 24px)",
  color: "#301607",
  fontWeight: 700,
  textAlign: "center",
  textTransform: "uppercase",
  marginBottom: 14,
  letterSpacing: "0.03em",
};

/** Zone A: precise, engine-calculated Vedic chart sections and AI reading. */
export default function ZoneA_Chart({ kundali }: ZoneAChartProps) {
  const { t } = useTranslation();
  if (!kundali) return null;

  return (
    <section aria-label={t("kundali.results.zoneA.label", { defaultValue: "Your Chart" })} data-testid="zone-chart">
      <ZoneDivider
        label={t("kundali.results.zoneA.label", { defaultValue: "Your Chart" })}
        caption={t("kundali.results.zoneA.caption", { defaultValue: "Calculated from your birth date, time & place" })}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
        <div className="r-sec">
          <KundaliSummary k={kundali} />
        </div>
        <div className="r-sec">
          <KundaliGuide k={kundali} />
        </div>
        <div className="r-sec">
          <h3 style={chartHeadingStyle}>{t("birthChart.results.chartDetails")}</h3>
          <p className="mb-4 text-center text-sm text-[#6B4A37]">
            {t(`birthChart.calculation.${kundali.method.ayanamsaMode ?? "icrc"}`)}
          </p>
          <KundaliPanels k={kundali} />
        </div>
        <div className="r-sec">
          <KundaliAiReading k={kundali} />
        </div>
      </div>
    </section>
  );
}
