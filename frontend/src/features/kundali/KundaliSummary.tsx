import { useTranslation } from "react-i18next";
import SimpleReading, { hasReading } from "@/components/astrology/SimpleReading";
import type { KundaliResult } from "./types";
import { buildKundaliReading } from "./kundaliReading";

/** "Your chart in short": the Kundali's summary, positives, challenges and guidance, with the technical details collapsed. */
export const KundaliSummary = ({ k }: { k: KundaliResult }) => {
  const { t } = useTranslation(); // re-renders on a language change, so the reading built below follows it
  const reading = buildKundaliReading(k);
  if (!hasReading(reading)) return null;
  return (
    <section className="rounded-2xl border border-[#B96F58]/50 bg-[#FFF8F3] p-4 sm:p-5" data-testid="kundali-summary" aria-label={t("kundali.summary.title")}>
      <h2 className="mb-3 text-xl font-semibold text-[#54202e] sm:text-2xl">{t("kundali.summary.title")}</h2>
      <SimpleReading reading={reading} testId="kundali-reading" />
    </section>
  );
};

export default KundaliSummary;
