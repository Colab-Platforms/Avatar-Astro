import { useState, type CSSProperties } from "react";
import { Compass, Heart, Star, Target } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGlossary } from "@/i18n/glossary";
import { rashiPrimary } from "@/lib/rashiNames";
import { INSIGHT_EXTRA, INSIGHT_TABS, RASHI_BY_SIGN, getInsightText } from "./resultsData";

export interface LifeAreaInsightsProps {
  zodiac: string;
  name: string;
  lifePath: number;
}

const cardStyle: CSSProperties = {
  background: "rgba(255, 248, 243, 0.85)",
  border: "1px solid rgba(84, 32, 46, 0.16)",
  borderRadius: 16,
  padding: "28px 24px",
};

const sectionTitle: CSSProperties = {
  fontFamily: "'DM Sans', system-ui, sans-serif",
  fontSize: "clamp(20px,3.2vw,24px)",
  color: "#45232a",
  fontWeight: 700,
  textAlign: "center",
  textTransform: "uppercase",
  marginBottom: 24,
  letterSpacing: "0.03em",
};

export default function LifeAreaInsights({ zodiac, name, lifePath }: LifeAreaInsightsProps) {
  const { t } = useTranslation();
  const { g } = useGlossary();
  const [insightTab, setInsightTab] = useState<string>("love");

  const activeTab = INSIGHT_TABS.find((tb) => tb.key === insightTab) ?? INSIGHT_TABS[0];
  const rashiName = rashiPrimary(zodiac || RASHI_BY_SIGN[zodiac] || zodiac);
  // The written insights are keyed by sign id; show them under the Vedic Rashi name, never the Western sign name.
  const insightText = getInsightText(insightTab, zodiac, name, lifePath).replace(new RegExp("\\b" + zodiac + "\\b", "g"), rashiName);
  const insightExtra = INSIGHT_EXTRA[insightTab] ?? INSIGHT_EXTRA.love;

  const sideItems = [
    {
      id: "pattern",
      label: t("birthChart.insights.pattern"),
      text: t(`birthChart.insightExtra.${insightTab}.pattern`, { defaultValue: insightExtra.pattern }),
      Icon: Heart,
    },
    {
      id: "focus",
      label: t("birthChart.insights.focus"),
      text: t(`birthChart.insightExtra.${insightTab}.focus`, { defaultValue: insightExtra.focus }),
      Icon: Target,
    },
    {
      id: "growth",
      label: t("birthChart.insights.growth"),
      text: t(`birthChart.insightExtra.${insightTab}.growth`, { defaultValue: insightExtra.growth }),
      Icon: Compass,
    },
  ];

  return (
    <div className="r-sec">
      <div style={sectionTitle}>{t("birthChart.insights.title")}</div>
      <div style={cardStyle}>
        <div className="bcp-tabs" role="tablist" aria-label={t("birthChart.insights.areas")}>
          {INSIGHT_TABS.map((tb) => (
            <button
              key={tb.key}
              type="button"
              role="tab"
              aria-selected={insightTab === tb.key}
              onClick={() => setInsightTab(tb.key)}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: "12px 18px",
                fontSize: 15,
                fontWeight: 600,
                color: insightTab === tb.key ? "#45232a" : "#805B58",
                borderBottom: insightTab === tb.key ? `2px solid ${tb.color}` : "2px solid transparent",
              }}
            >
              {t(`birthChart.insightTabs.${tb.key}`, { defaultValue: tb.label })}
            </button>
          ))}
        </div>

        <div key={insightTab} role="tabpanel" className="r-sec bcp-insight" style={{ animationDuration: "0.35s" }}>
          <div
            style={{
              width: 200,
              height: 200,
              borderRadius: "50%",
              overflow: "hidden",
              border: `1px solid ${activeTab.color}44`,
              boxShadow: `0 0 30px ${activeTab.color}33`,
            }}
          >
            <img src={activeTab.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>

          <div>
            <div style={{ fontSize: 24, fontWeight: 800, color: "#45232a", marginBottom: 6 }}>
              {t(`birthChart.insightTabs.${activeTab.key}`, { defaultValue: activeTab.label })}
            </div>
            <div style={{ fontSize: 13, color: "#805B58", marginBottom: 14 }}>
              {t("birthChart.insights.themes", { sign: g("rashi", zodiac) })}
            </div>
            <div style={{ fontSize: 16, lineHeight: 1.7, color: "#805B58", marginBottom: 20 }}>
              {insightText}
            </div>
            <div
              style={{
                background: "rgba(84, 32, 46,0.06)",
                border: "1px solid rgba(84, 32, 46,0.25)",
                borderRadius: 12,
                padding: "16px 18px",
              }}
            >
              <div
                style={{
                  color: "#54202e",
                  fontWeight: 700,
                  fontSize: 14,
                  marginBottom: 6,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <Star size={16} /> {t("birthChart.insights.prompt")}
              </div>
              <div style={{ fontSize: 15, color: "#45232a" }}>
                {t(`birthChart.insightExtra.${insightTab}.advice`, { defaultValue: insightExtra.advice })}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {sideItems.map(({ id, label, text, Icon }) => (
              <div key={id} style={{ display: "flex", gap: 12 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: "50%",
                    background: "rgba(84, 32, 46,0.1)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Icon size={16} color="#ff7e47" />
                </div>
                <div>
                  <div style={{ color: "#45232a", fontWeight: 700, fontSize: 15, marginBottom: 3 }}>{label}</div>
                  <div style={{ color: "#805B58", fontSize: 14, lineHeight: 1.5 }}>{text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
