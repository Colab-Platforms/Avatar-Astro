import { useTranslation } from "react-i18next";
import KundaliGrowthGuide from "../KundaliGrowthGuide";
import type { KundaliResult } from "../types";
import LifeAreaInsights from "./LifeAreaInsights";
import SunSignLifePathCards from "./SunSignLifePathCards";
import ZoneDivider from "./ZoneDivider";

export interface ZoneBProfileProps {
  name: string;
  zodiac: string;
  lifePath: number;
  dob: string;
  kundali: KundaliResult | null;
}

/** Zone B: general sign- and numerology-based guidance, clearly separated from the calculated chart. */
export default function ZoneB_Profile({ name, zodiac, lifePath, dob, kundali }: ZoneBProfileProps) {
  const { t } = useTranslation();

  return (
    <section aria-label={t("kundali.results.zoneB.label", { defaultValue: "Your Profile" })} data-testid="zone-profile">
      <ZoneDivider
        label={t("kundali.results.zoneB.label", { defaultValue: "Your Profile" })}
        caption={t("kundali.results.zoneB.caption", { defaultValue: "General guidance for your sign & number" })}
      />
      <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
        <SunSignLifePathCards zodiac={zodiac} lifePath={lifePath} dob={dob} kundali={kundali} />
        <LifeAreaInsights zodiac={zodiac} name={name} lifePath={lifePath} />
        {kundali && (
          <div className="r-sec">
            <KundaliGrowthGuide
              k={kundali}
              sunSign={(kundali.sun.rashi || kundali.sun.candidates[0] || { sign: zodiac }).sign}
              lifePath={lifePath}
              name={name}
            />
          </div>
        )}
      </div>
    </section>
  );
}
