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
      <div role="status" className="ivk-daily ivk-daily-loading">
        {t("innerVoice.daily.loading")}
      </div>
    );
  }
  const c = reading.calendar;
  return (
    <section data-testid="daily-reading" aria-labelledby="daily-reading-title" className="ivk-daily">
      <svg className="ivk-daily-rings" viewBox="0 0 200 200" fill="none" aria-hidden="true" focusable="false">
        {[34, 62, 90].map((r, i) => (
          <circle key={r} cx="100" cy="100" r={r} stroke="#B58A50" strokeWidth=".8" opacity={0.55 - i * 0.14} />
        ))}
      </svg>
      <p className="ivk-eyebrow">{t("innerVoice.daily.eyebrow")}</p>
      <h2 id="daily-reading-title" className="ivk-daily-title">{t("innerVoice.daily.title")}</h2>

      {c && (
        <dl className="ivk-daily-grid">
          <div><dt>{t("innerVoice.daily.weekday")}</dt><dd>{c.vara}</dd></div>
          <div><dt>{t("innerVoice.daily.tithi")}</dt><dd>{c.tithi} ({c.paksha})</dd></div>
          <div><dt>{t("innerVoice.daily.nakshatra")}</dt><dd>{c.nakshatra}</dd></div>
          <div><dt>{t("innerVoice.daily.month")}</dt><dd>{c.masa}</dd></div>
        </dl>
      )}

      <figure className="ivk-daily-verse">
        <blockquote lang="sa">{reading.verse.devanagari}</blockquote>
        {reading.verse.transliteration && <p className="ivk-daily-translit">{reading.verse.transliteration}</p>}
        <p className="ivk-daily-meaning">{reading.verse.meaning}</p>
        <figcaption>
          {reading.verse.reference} · {reading.verse.origin === "knowledge-base" ? t("innerVoice.daily.reviewed") : t("innerVoice.daily.builtIn")}
        </figcaption>
      </figure>

      <div className="ivk-daily-focus">
        <p className="ivk-daily-focus-title">{t("innerVoice.daily.focusTitle")}</p>
        <p>{t(`innerVoice.daily.focus.${reading.focus}`)}</p>
        <p className="ivk-daily-note">{t("innerVoice.daily.note")}</p>
      </div>
    </section>
  );
}
