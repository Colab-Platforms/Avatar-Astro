import { useTranslation } from "react-i18next";
import EducationSection from "@/components/EducationSection";

export default function PalmEducation() {
  const { t } = useTranslation();
  return <EducationSection
    idPrefix="palm"
    layout="split"
    title={t("palm.education.title")}
    blocks={[
      { heading: t("palm.education.b0.heading"), paragraphs: [t("palm.standard.educationAbout")] },
      { heading: t("palm.education.b1.heading"), paragraphs: [t("palm.standard.educationUse"), t("palm.standard.educationRules")] },
    ]}
    disclaimer={t("palm.education.disclaimer")}
  />;
}
