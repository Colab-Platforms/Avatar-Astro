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
  <section className="rounded-2xl border border-[#54202e]/20 bg-[#FFF8F3] p-4 sm:p-5" data-testid={testId} aria-label={title}>
    <h3 className="text-lg font-semibold text-[#54202e] sm:text-xl">{title}</h3>
    <p className="mb-3 text-sm italic text-[#805B58]">{question}</p>
    {items.length === 0 ? (
      <p className="text-base text-[#805B58]">{t("kundali.guide.emptyGroup")}</p>
    ) : (
      <ul className="space-y-3">
        {items.map((it) => (
          <li key={it.title} className="rounded-xl border border-[#54202e]/15 bg-[#FCEAE1]/60 p-3">
            <p className="font-semibold text-[#45232a]">{it.title}</p>
            <p className="mt-1 text-[15.5px] leading-relaxed text-[#45232a]"><span className="mr-1 rounded bg-[#54202e] px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#FCEAE1]">{t("kundali.guide.inYourChart")}</span>{it.fact}</p>
            <p className="mt-1.5 text-[15.5px] leading-relaxed text-[#805B58]"><span className="mr-1 rounded bg-[#B96F58] px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#45232a]">{t("kundali.guide.traditionally")}</span>{it.meaning}</p>
          </li>
        ))}
      </ul>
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
    <div className="space-y-4" data-testid="kundali-guide">
      <section className="rounded-2xl border border-[#B96F58]/50 bg-[#FFF4EC] p-4 sm:p-5" data-testid="kundali-intro">
        <h2 className="text-xl font-semibold text-[#54202e] sm:text-2xl">{t("kundali.guide.introTitle")}</h2>
        <p className="mt-2 text-base leading-relaxed text-[#45232a]">
          {t("kundali.guide.introBody")}
          <strong> {t("kundali.guide.inYourChartBold")}</strong> {t("kundali.guide.introMid")} <strong>{t("kundali.guide.traditionallyBold")}</strong> {t("kundali.guide.introEnd")}
        </p>
      </section>

      <Block testId="kundali-personality" title={t("kundali.guide.personality.title")} question={t("kundali.guide.personality.question")} items={g.personality} />
      <Block testId="kundali-important" title={t("kundali.guide.important.title")} question={t("kundali.guide.important.question")} items={g.important} />

      {g.notes.length > 0 && (
        <ul className="list-disc space-y-1 rounded-2xl border border-[#54202e]/20 bg-[#FFF8F3] p-4 pl-8 text-[15.5px] text-[#45232a]" data-testid="kundali-guide-notes">
          {g.notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      )}

    </div>
  );
};

export default KundaliGuide;
