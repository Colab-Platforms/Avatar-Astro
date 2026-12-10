import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { relatedVerse } from "@/lib/knowledge";

/** A published verse on the subject of the latest question. Shows nothing when none is published or found. */
export default function RelatedVerse({ question }: { question: string }) {
  const { t, i18n } = useTranslation();
  const [verse, setVerse] = useState<{ question: string; citation: string; meaning: string } | null>(null);
  useEffect(() => {
    let current = true;
    void relatedVerse(question, i18n.language.slice(0, 2)).then((v) => { if (current) setVerse(v && { question, ...v }); });
    return () => { current = false; };
  }, [question, i18n.language]);
  if (!verse || verse.question !== question) return null;
  return (
    <aside className="rounded-xl border border-[#C9873A]/40 bg-[#FFF7E6] px-3 py-2.5 text-[13px] leading-relaxed text-[#4A2E1F]" data-testid="karma-verse">
      <p className="font-semibold">{t("karma.relatedVerse")} · {verse.citation}</p>
      <p>{verse.meaning}</p>
    </aside>
  );
}
