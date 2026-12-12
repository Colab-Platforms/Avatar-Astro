import { Calendar, MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FEATURES } from "@/data/featureCatalog";
import { useGlossary } from "@/i18n/glossary";
import { rashiPrimary, rashiWithVedic } from "@/lib/rashiNames";
import {
  LIFE_PATH_TRAITS,
  MONTHS,
  RASHI_BY_SIGN,
  ZODIAC_HERO_TRAITS,
  ZODIAC_IMAGES,
  formatCoord,
} from "./resultsData";
import type { ChartData } from "./types";

export type ResultsHeroProps = ChartData;

export default function ResultsHero({ name, zodiac, lifePath, dob, time, place, kundali }: ResultsHeroProps) {
  const { t } = useTranslation();
  const { g } = useGlossary();

  // Primary display name (English "Leo" in English, the language's own name elsewhere); the Vedic name is shown beside it.
  const rashiOf = (sign: string, fallback: string) => rashiPrimary(sign || fallback);
  const rashiName = rashiOf(zodiac, RASHI_BY_SIGN[zodiac] || zodiac);
  const zodiacImg = ZODIAC_IMAGES[zodiac] ?? ZODIAC_IMAGES.Leo;

  const [dy, dm, dd] = dob.split("-");
  const monthIdx = Math.max(0, Math.min(11, Number(dm) - 1));
  const dobFormatted = `${dd} ${t(`birthChart.months.${monthIdx}`, { defaultValue: MONTHS[monthIdx] })} ${dy}`;

  const heroDesc = t("birthChart.hero.desc", {
    rashi: rashiWithVedic(zodiac),
    traits: ZODIAC_HERO_TRAITS[zodiac]
      ? t(`birthChart.heroTraits.${zodiac}`, { defaultValue: ZODIAC_HERO_TRAITS[zodiac] })
      : t("birthChart.heroTraitsFallback"),
    lifePath,
    lpTraits: LIFE_PATH_TRAITS[lifePath]
      ? t(`birthChart.lifePathTraits.${lifePath}`, { defaultValue: LIFE_PATH_TRAITS[lifePath] })
      : t("birthChart.lifePathFallbackHero"),
  });

  const rashiLine = kundali?.moon.rashi
    ? t("birthChart.hero.chandra", { rashi: rashiOf(kundali.moon.rashi.sign, kundali.moon.rashi.name).toUpperCase() })
    : kundali
      ? t("birthChart.hero.chandraUnknown")
      : t("birthChart.hero.surya", { rashi: rashiName.toUpperCase() });

  return (
    <div className="r-sec bcp-hero">
      <div>
        <div style={{ color: "#805B58", fontWeight: 700, fontSize: 14, letterSpacing: "0.15em", marginBottom: 12 }}>
          {t("birthChart.hero.eyebrow", { feature: FEATURES.birthChart.name.toUpperCase() })}
        </div>
        <h1
          style={{
            fontFamily: "'DM Sans', system-ui, sans-serif",
            fontSize: "clamp(30px,5vw,52px)",
            color: "#45232a",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            marginBottom: 16,
            lineHeight: 1.1,
            wordBreak: "break-word",
          }}
        >
          {name}
        </h1>
        <div style={{ color: "#54202e", fontWeight: 700, fontSize: 18, marginBottom: 20 }}>
          {rashiLine} &nbsp;•&nbsp; {t("birthChart.hero.lifePath", { n: lifePath })}
        </div>
        <p style={{ fontSize: 18, fontStyle: "italic", lineHeight: 1.7, color: "#45232a", marginBottom: 28 }}>
          {heroDesc}
        </p>
        <div className="bcp-facts">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 44, height: 44, borderRadius: "50%", background: "rgba(84, 32, 46,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Calendar size={20} color="#54202e" />
            </div>
            <div style={{ textAlign: "left" }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{t("birthChart.hero.born", { date: dobFormatted })}</div>
              <div style={{ fontSize: 13, color: "#805B58" }}>{time || t("birthChart.hero.noTime")}</div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 44, height: 44, borderRadius: "50%", background: "rgba(84, 32, 46,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <MapPin size={20} color="#ff7e47" />
            </div>
            <div style={{ textAlign: "left" }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>
                {place?.name ? `${place.name}${place.country ? ", " + place.country : ""}` : t("birthChart.hero.noPlace")}
              </div>
              <div style={{ fontSize: 13, color: "#805B58" }}>
                {place?.latitude != null
                  ? `${formatCoord(place.latitude, "N", "S")}, ${formatCoord(place.longitude, "E", "W")} · ${place.timezone}`
                  : "—"}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="bcp-hero-art">
        <div
          style={{
            position: "absolute",
            inset: "2%",
            borderRadius: "50%",
            background: "radial-gradient(circle,rgba(84, 32, 46,0.18),transparent 70%)",
            filter: "blur(20px)",
          }}
        />
        <img src={zodiacImg} alt={t("birthChart.hero.symbolAlt", { sign: g("rashi", zodiac) })} style={{ position: "relative" }} />
      </div>
    </div>
  );
}
