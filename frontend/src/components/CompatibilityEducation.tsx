import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import EducationSection, { EducationBlock } from "@/components/EducationSection";
import { FEATURES } from "@/data/featureCatalog";
import { FEATURE_FAQS } from "@/data/featureFaqs";

/** The eight Ashtakoota Kootas and their maximum points (they add up to 36). Koota names are technical terms and stay as they are. */
const KOOTAS: [string, string][] = [["Varna", "1"], ["Vashya", "2"], ["Tara", "3"], ["Yoni", "4"], ["Graha Maitri", "5"], ["Gana", "6"], ["Bhakoot", "7"], ["Nadi", "8"]];

// The English text lives in the dictionary under compat.edu.*; the shape (block order, list lengths) is fixed here.
const blocks = (t: TFunction): EducationBlock[] => {
  const k = (key: string) => t(`compat.edu.${key}`);
  const list = (key: string, n: number) => Array.from({ length: n }, (_, i) => k(`${key}.${i}`));
  return [
    { heading: k("what.heading"), paragraphs: list("what.p", 2) },
    { heading: k("how.heading"), list: list("how.list", 3), ordered: true },
    { heading: k("details.heading"), list: list("details.list", 3), after: list("details.after", 1) },
    {
      heading: k("calc.heading"),
      paragraphs: list("calc.p", 1),
      table: {
        caption: k("calc.table.caption"),
        head: list("calc.table.head", 3),
        rows: KOOTAS.map(([name, points], i) => [name, points, k(`calc.table.k${i}`)]),
      },
      after: list("calc.after", 2),
    },
    { heading: k("understand.heading"), list: list("understand.list", 3), after: list("understand.after", 1) },
  ];
};

const faqs = FEATURE_FAQS.compatibility;


export default function CompatibilityEducation() {
  const { t } = useTranslation();
  return <EducationSection audioToolSlug={FEATURES.compatibility.id} idPrefix="compat" title={t("compat.edu.title")} blocks={blocks(t)} faqs={faqs} disclaimer={t("compat.edu.disclaimer")} />;
}
