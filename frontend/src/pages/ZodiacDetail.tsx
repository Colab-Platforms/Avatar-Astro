import { Link, Navigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { zodiacSigns, useZodiacText, findRashi, rashiPath } from "@/data/zodiacData";
import NewLayoutSignPage from "@/components/zodiac/NewLayoutSignPage";

/** What each element traditionally stands for — general tradition, not a prediction. */
const ELEMENT_NOTES: Record<string, string> = {
  Fire: "In traditional astrology, Fire signs are linked with energy, initiative and enthusiasm.",
  Earth: "In traditional astrology, Earth signs are linked with practicality, patience and steadiness.",
  Air: "In traditional astrology, Air signs are linked with ideas, communication and social connection.",
  Water: "In traditional astrology, Water signs are linked with feeling, intuition and emotional depth.",
};

const ZodiacDetail = () => {
  const { t } = useTranslation();
  const z = useZodiacText();
  const { sign = "" } = useParams<{ sign: string }>();
  const zodiac = findRashi(sign);
  const index = zodiac ? zodiacSigns.indexOf(zodiac) : -1;

  if (!zodiac) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 pt-[72px] text-center">
        <h1 className="mb-3 font-home-serif text-3xl text-primary">{t("zodiac.detail.notFoundTitle")}</h1>
        <p className="mb-6 text-muted-foreground">{t("zodiac.detail.notFoundBody", { sign })}</p>
        <Link to="/zodiac" className="btn-outline-cosmic rounded-lg px-6 py-3">
          {t("zodiac.detail.viewAll")}
        </Link>
      </main>
    );
  }

  // The Rashi name is the canonical URL; an older sign-name URL ("/zodiac/aries") is sent there.
  if (sign !== zodiac.rashi) return <Navigate to={rashiPath(zodiac)} replace />;

  const prev = zodiacSigns[(index + 11) % 12];
  const next = zodiacSigns[(index + 1) % 12];
  const ruler = zodiac.ruling;
  const rulerLabel = z.lord(zodiac.ruling);

  return (
    <NewLayoutSignPage
      zodiac={zodiac} prev={prev} next={next} ruler={ruler} rulerLabel={rulerLabel}
      elementNote={t(`zodiac.detail.elementNotes.${zodiac.element}`, { defaultValue: ELEMENT_NOTES[zodiac.element] })}
    />
  );
};

export default ZodiacDetail;
