import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { publishedRules } from "@/lib/knowledge";
import { buildFactKey } from "@/lib/knowledgeForm";
import type { KundaliResult } from "./types";
import { buildKundaliGuide, type Insight } from "./kundaliInsights";

// "Your chart in plain words": sections built from the calculated chart. Each point shows the calculated FACT first and the
// traditional MEANING second, so a reader can always tell what the chart says from what tradition says about it.

const Block = ({ title, question, items, testId }: { title: string; question: string; items: Insight[]; testId: string }) => {
  const { t } = useTranslation();
  return (
  <section data-testid={testId} aria-label={title}>
    <h3 className="font-home-serif text-base font-semibold text-[#54202e]">{title}</h3>
    <p className="mb-2 text-sm italic text-[#805B58]">{question}</p>
    {items.length === 0 ? (
      <p className="text-base text-[#805B58]">{t("kundali.guide.emptyGroup")}</p>
    ) : (
      <div className="bc-grid-2">
        {items.map((it) => (
          <div key={it.title} className="bc-item">
            <h4 className="m-0 mb-1.5 text-[15.5px] font-semibold text-[#45232a]">{it.title}</h4>
            <p className="text-[15px] leading-relaxed text-[#45232a]"><span className="bc-lab bc-lab--chart">{t("kundali.guide.inYourChart")}</span>{it.fact}</p>
            <p className="mt-1.5 text-[15px] leading-relaxed text-[#805B58]"><span className="bc-lab bc-lab--trad">{t("kundali.guide.traditionally")}</span>{it.meaning}</p>
          </div>
        ))}
      </div>
    )}
  </section>
  );
};

export const KundaliGuide = ({ k }: { k: KundaliResult }) => {
  const { t, i18n } = useTranslation(); // re-renders on a language change, so the sentences built below follow it
  const lang = i18n?.language?.slice(0, 2) ?? "en";
  const facts = [
    k.lagna ? buildFactKey("lagna", k.lagna.rashi.sign) : "",
    k.moon?.rashi ? buildFactKey("moon", k.moon.rashi.sign) : "",
    k.dasha?.mahadasha ? buildFactKey("dasha", k.dasha.mahadasha.lord) : "",
  ].filter(Boolean).join(",");
  const [reviewed, setReviewed] = useState<{ key: string; rules: Record<string, string> }>({ key: "", rules: {} });
  useEffect(() => {
    let current = true;
    void publishedRules(facts ? facts.split(",") : [], lang).then((rules) => { if (current) setReviewed({ key: `${lang}|${facts}`, rules }); });
    return () => { current = false; };
  }, [facts, lang]);
  const g = buildKundaliGuide(k, reviewed.key === `${lang}|${facts}` ? reviewed.rules : {});
  return (
    <section className="bc-card space-y-5" data-testid="kundali-guide">
      <div data-testid="kundali-intro">
        <h2 className="bc-title">{t("kundali.guide.introTitle")}</h2>
        <p className="mt-1 text-sm leading-relaxed text-[#805B58]">
          {t("kundali.guide.introBody")}
          <strong> {t("kundali.guide.inYourChartBold")}</strong> {t("kundali.guide.introMid")} <strong>{t("kundali.guide.traditionallyBold")}</strong> {t("kundali.guide.introEnd")}
        </p>
      </div>

      <Block testId="kundali-personality" title={t("kundali.guide.personality.title")} question={t("kundali.guide.personality.question")} items={g.personality} />
      <Block testId="kundali-important" title={t("kundali.guide.important.title")} question={t("kundali.guide.important.question")} items={g.important} />

      {g.notes.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-[15px] text-[#805B58]" data-testid="kundali-guide-notes">
          {g.notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      )}

    </section>
  );
};

export default KundaliGuide;
