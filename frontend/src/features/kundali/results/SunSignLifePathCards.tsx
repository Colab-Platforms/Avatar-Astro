import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { zodiacSigns, useZodiacText } from "@/data/zodiacData";
import { useGlossary } from "@/i18n/glossary";
import { rashiPrimary } from "@/lib/rashiNames";
import type { KundaliResult } from "../types";
import {
  LIFE_PATH_TRAITS,
  RASHI_BY_SIGN,
  ZODIAC_SYMBOLS,
  lifePathWorking,
} from "./resultsData";

export interface SunSignLifePathCardsProps {
  zodiac: string;
  lifePath: number;
  dob: string;
  kundali?: KundaliResult | null;
}

const cardStyle: CSSProperties = {
  background: "rgba(251, 245, 236, 0.85)",
  border: "1px solid rgba(89, 34, 9, 0.16)",
  borderRadius: 16,
  padding: 28,
};

const smallLabel: CSSProperties = {
  color: "#6B4A37",
  fontWeight: 700,
  fontSize: 13,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  marginBottom: 10,
};

export default function SunSignLifePathCards({ zodiac, lifePath, dob, kundali }: SunSignLifePathCardsProps) {
  const { t } = useTranslation();
  const { g } = useGlossary();
  const zt = useZodiacText();

  const rashiOf = (sign: string, fallback: string) => rashiPrimary(sign || fallback);
  const rashiName = rashiOf(zodiac, RASHI_BY_SIGN[zodiac] || zodiac);
  const sign = zodiacSigns.find((z) => z.name === zodiac);
  const working = lifePathWorking(dob);

  return (
    <div className="r-sec bcp-two">
      <div className="r-hcard" style={cardStyle}>
        <div style={smallLabel}>{t("birthChart.card.chandraLabel")}</div>
        <div style={{ color: "#301607", fontWeight: 800, fontSize: 26, marginBottom: 2 }}>
          {rashiName} {ZODIAC_SYMBOLS[zodiac]}
        </div>
        <div data-testid="rashi-secondary" style={{ color: "#592209", fontSize: 16, marginBottom: 6 }}>
          {zt.vedic(zodiac)}
        </div>
        {kundali && !kundali.moon.certain && kundali.moon.candidates.length > 1 && (
          <p
            data-testid="moon-uncertain"
            style={{ fontSize: 14, lineHeight: 1.5, color: "#6B4A37", margin: "0 0 12px" }}
          >
            {t("birthChart.card.moonUncertain", {
              signs: kundali.moon.candidates.map((c) => rashiOf(c.sign, c.name)).join(" / "),
              first: rashiName,
            })}
          </p>
        )}
        {sign && (
          <>
            <div style={{ color: "rgba(48,22,7,0.85)", fontSize: 15, marginBottom: 14 }}>
              {zt.element(sign.element)} · {t("birthChart.card.ruler", { ruler: zt.lord(sign.ruling) })}
            </div>
            <p style={{ fontSize: 16, lineHeight: 1.65, color: "#4A2E1F", marginBottom: 16 }}>
              {zt.description(sign)}
            </p>
            <div style={{ marginBottom: 12 }}>
              {sign.traits.map((tr, i) => (
                <span key={tr} className="bcp-chip">
                  {zt.trait(sign, i)}
                </span>
              ))}
            </div>
            <div style={{ fontSize: 15, lineHeight: 1.6, color: "#4A2E1F" }}>
              <b style={{ color: "#301607" }}>{t("birthChart.card.strengths")}</b>{" "}
              {sign.strengths.map((_, i) => zt.strength(sign, i)).join(", ")}.
              <br />
              <b style={{ color: "#301607" }}>{t("birthChart.card.watch")}</b>{" "}
              {sign.weaknesses.map((_, i) => zt.weakness(sign, i)).join(", ")}.
            </div>
            <Link
              to={`/zodiac/${sign.rashi}`}
              style={{ display: "inline-block", marginTop: 16, color: "#592209", fontWeight: 700, fontSize: 14 }}
            >
              {t("birthChart.card.readFull", { sign: g("rashi", zodiac) })}
            </Link>
          </>
        )}
      </div>

      <div className="r-hcard" style={cardStyle}>
        <div style={smallLabel}>{t("birthChart.card.lifePathLabel")}</div>
        <div style={{ color: "#301607", fontWeight: 800, fontSize: 26, marginBottom: 14 }}>
          {t("birthChart.hero.lifePathTitle", { n: lifePath })}
        </div>
        <p style={{ fontSize: 16, lineHeight: 1.65, color: "#4A2E1F", marginBottom: 16 }}>
          {t("birthChart.card.numerology", {
            n: lifePath,
            traits: LIFE_PATH_TRAITS[lifePath]
              ? t(`birthChart.lifePathTraits.${lifePath}`, { defaultValue: LIFE_PATH_TRAITS[lifePath] })
              : t("birthChart.lifePathFallbackCard"),
          })}
        </p>
        <div style={{ ...smallLabel, marginBottom: 6 }}>{t("birthChart.card.working")}</div>
        <div
          data-testid="lp-working"
          style={{
            fontFamily: "'Space Mono',monospace",
            fontSize: 14,
            lineHeight: 1.9,
            color: "#301607",
            background: "rgba(89,34,9,0.05)",
            border: "1px solid rgba(89,34,9,0.28)",
            borderRadius: 10,
            padding: "12px 14px",
          }}
        >
          {working.map((w, i) => (
            <div key={i}>{w}</div>
          ))}
          <div style={{ color: "#592209" }}>{t("birthChart.card.lifePathEquals", { n: lifePath })}</div>
        </div>
        <p style={{ fontSize: 13, lineHeight: 1.6, color: "#6B4A37", marginTop: 10 }}>
          {t("birthChart.card.digitsNote", { dob })}
        </p>
      </div>
    </div>
  );
}
