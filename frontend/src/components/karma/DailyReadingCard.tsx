import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { fetchDailyReading, type DailyReading } from "@/lib/innerVoiceState";

/**
 * Today's reading: the calculated Hindu calendar, one verse and a focus for the day. The server builds it once a day from
 * calculation and stored text (no AI), so the verse is shown exactly as stored, with where it comes from.
 */
export default function DailyReadingCard() {
  const { t, i18n } = useTranslation();
  const [reading, setReading] = useState<DailyReading | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setFailed(false);
    fetchDailyReading()
      .then((r) => live && setReading(r))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [i18n.language]);

  if (failed) return null;
  if (!reading) {
    return (
      <div role="status" className="mx-auto max-w-3xl rounded-3xl border border-[#E58A45]/30 bg-[#FFFBF3] p-6 text-center text-sm text-[#592209]/70">
        {t("innerVoice.daily.loading")}
      </div>
    );
  }
  const c = reading.calendar;
  return (
    <section data-testid="daily-reading" aria-labelledby="daily-reading-title" className="mx-auto max-w-3xl rounded-3xl border border-[#E58A45]/40 bg-[#FFFBF3] p-6 text-[#301607] shadow-[0_12px_30px_-24px_rgba(89,34,9,.5)] sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B4532A]">{t("innerVoice.daily.eyebrow")}</p>
      <h2 id="daily-reading-title" className="mt-1 font-home-serif text-2xl text-[#592209]">{t("innerVoice.daily.title")}</h2>

      {c && (
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div><dt className="text-[#592209]/60">{t("innerVoice.daily.weekday")}</dt><dd className="font-medium">{c.vara}</dd></div>
          <div><dt className="text-[#592209]/60">{t("innerVoice.daily.tithi")}</dt><dd className="font-medium">{c.tithi} ({c.paksha})</dd></div>
          <div><dt className="text-[#592209]/60">{t("innerVoice.daily.nakshatra")}</dt><dd className="font-medium">{c.nakshatra}</dd></div>
          <div><dt className="text-[#592209]/60">{t("innerVoice.daily.month")}</dt><dd className="font-medium">{c.masa}</dd></div>
        </dl>
      )}

      <figure className="mt-6 border-l-2 border-[#E9C46A] pl-4">
        <blockquote lang="sa" className="whitespace-pre-line font-home-serif text-lg leading-relaxed text-[#592209]">{reading.verse.devanagari}</blockquote>
        {reading.verse.transliteration && <p className="mt-2 whitespace-pre-line text-sm italic text-[#592209]/70">{reading.verse.transliteration}</p>}
        <p className="mt-3 text-base leading-relaxed">{reading.verse.meaning}</p>
        <figcaption className="mt-2 text-xs text-[#592209]/70">
          {reading.verse.reference} · {reading.verse.origin === "knowledge-base" ? t("innerVoice.daily.reviewed") : t("innerVoice.daily.builtIn")}
        </figcaption>
      </figure>

      <div className="mt-6 rounded-2xl bg-[#F5E9D6]/60 p-4">
        <p className="text-sm font-semibold text-[#592209]">{t("innerVoice.daily.focusTitle")}</p>
        <p className="mt-1 text-sm leading-relaxed">{t(`innerVoice.daily.focus.${reading.focus}`)}</p>
        <p className="mt-2 text-xs text-[#592209]/60">{t("innerVoice.daily.note")}</p>
      </div>
    </section>
  );
}
