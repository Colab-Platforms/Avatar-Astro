import { useTranslation } from "react-i18next";
import { AdvancedDetails } from "@/components/astrology/SimpleReading";

/** The collapsed "how this reading is made" section shared by the daily and weekly horoscopes (they use the same method). */
export const HoroscopeBasis = ({ testId = "horoscope-basis" }: { testId?: string }) => {
  const { t } = useTranslation();
  return (
    <AdvancedDetails
      testId={testId}
      hint={t("horoscope.basis.hint")}
      items={[
        { term: t("horoscope.basis.sunSign.term"), plain: t("horoscope.basis.sunSign.plain"), detail: t("horoscope.basis.sunSign.detail") },
        { term: t("horoscope.basis.noTransits.term"), plain: t("horoscope.basis.noTransits.plain"), detail: t("horoscope.basis.noTransits.detail") },
        { term: t("horoscope.basis.personal.term"), plain: t("horoscope.basis.personal.plain"), detail: t("horoscope.basis.personal.detail") },
      ]}
    />
  );
};

export default HoroscopeBasis;
