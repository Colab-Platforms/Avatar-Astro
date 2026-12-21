import { useTranslation } from "react-i18next";
import "./karmaJourney.css";

/** Page-scoped presentation for Know Your Karma. No data, API or calculation lives here. */

const G = "#B58A50"; // champagne gold
const B = "#6F2038"; // burgundy

export function KarmaHero({ latestScore, daysSaved, scoreLabel, daysLabel }: { latestScore: number | null; daysSaved: number; scoreLabel: string; daysLabel: string }) {
  const { t } = useTranslation();
  return (
    <header className="ivk-hero">
      <div className="ivk-wrap ivk-hero-in">
        <p className="ivk-eyebrow">{t("innerVoice.journey.eyebrow", { defaultValue: "Your Journey. Your Karma." })}</p>
        <h1 className="ivk-h1">{t("innerVoice.journey.heading", { defaultValue: "Every Action Leaves an Imprint." })}</h1>
        <p className="ivk-lead">{t("innerVoice.journey.lead", { defaultValue: "Your thoughts, choices and actions shape the journey you walk. Discover the deeper patterns of your karma and understand the path ahead." })}</p>
        <a href="#iv-chat" className="ivk-cta">{t("innerVoice.journey.cta", { defaultValue: "Explore Your Karma" })} <span aria-hidden="true">→</span></a>
        {latestScore !== null && (
          <div className="ivk-stats">
            <div><b>{latestScore}</b><span>{scoreLabel}</span></div>
            <div><b>{daysSaved}</b><span>{daysLabel}</span></div>
          </div>
        )}
      </div>
    </header>
  );
}

/** Thought, action, consequence: one continuous golden thread, wavy on wide screens and vertical on phones. */
export function KarmaConnected() {
  const { t } = useTranslation();
  const steps = [
    { key: "thought", label: "Thought", text: "Where every intention begins." },
    { key: "action", label: "Action", text: "The choices we make." },
    { key: "consequence", label: "Consequence", text: "The effects our actions create." },
  ];
  return (
    <section className="ivk-wrap ivk-section" aria-labelledby="ivk-conn-h">
      <h2 id="ivk-conn-h" className="ivk-h2 ivk-center" data-rv>{t("innerVoice.journey.connectedHeading", { defaultValue: "Everything Is Connected." })}</h2>
      <div className="ivk-chain ivk-draw" data-rv>
        <svg className="ivk-chain-line" viewBox="0 0 1000 140" preserveAspectRatio="none" fill="none" aria-hidden="true" focusable="false">
          <path pathLength={1} d="M0 45C80 45 100 45 167 45C300 45 360 95 500 95C640 95 700 45 833 45C900 45 920 45 1000 45" stroke={G} strokeWidth="1.4" />
        </svg>
        <ol>
          {steps.map((s, i) => (
            <li key={s.key} className={`ivk-step ivk-step-${i + 1}`}>
              <span className="ivk-node" aria-hidden="true" />
              <span className="ivk-step-label">{t(`innerVoice.journey.${s.key}.label`, { defaultValue: s.label })}</span>
              <span className="ivk-step-text">{t(`innerVoice.journey.${s.key}.text`, { defaultValue: s.text })}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function KarmaBlueprintHead() {
  const { t } = useTranslation();
  return (
    <div className="ivk-bp-head" data-rv>
      <img src="/images/tools/inner-voice-emblem.webp" alt="" aria-hidden="true" width={76} height={70} className="ivk-seal" draggable={false} />
      <h2 className="ivk-h2">{t("innerVoice.journey.blueprintHeading", { defaultValue: "Discover Your Karmic Blueprint." })}</h2>
      <p className="ivk-sub">{t("innerVoice.journey.blueprintText", { defaultValue: "Explore the deeper patterns and influences connected with your journey." })}</p>
    </div>
  );
}

function ArtAccumulated() {
  return (
    <svg viewBox="0 0 400 200" fill="none" aria-hidden="true" focusable="false" className="ivk-dart ivk-dart-a">
      {[20, 36, 52, 68, 82, 95].map((r, i) => (
        <circle key={r} pathLength={1} cx="200" cy="100" r={r} stroke={i % 2 ? B : G} strokeWidth=".9" opacity={0.85 - i * 0.1} />
      ))}
      <circle cx="200" cy="100" r="4" fill={G} />
    </svg>
  );
}
function ArtUnfolding() {
  return (
    <svg viewBox="0 0 400 200" fill="none" aria-hidden="true" focusable="false" className="ivk-dart ivk-dart-b">
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} pathLength={1} d={`M-10 ${40 + i * 30}C90 ${i * 10} 170 ${190 - i * 14} 270 ${100 + i * 6}S380 ${30 + i * 20} 420 ${60 + i * 24}`} stroke={i % 2 ? B : G} strokeWidth="1" opacity={0.9 - i * 0.12} strokeLinecap="round" />
      ))}
    </svg>
  );
}
function ArtCreating() {
  return (
    <svg viewBox="0 0 400 200" fill="none" aria-hidden="true" focusable="false" className="ivk-dart ivk-dart-c">
      <g className="ivk-ripples">
        {[0, 1, 2].map((i) => (
          <circle key={i} cx="200" cy="100" r="26" stroke={G} strokeWidth="1" style={{ animationDelay: `${i * 1.6}s` }} />
        ))}
      </g>
      <circle cx="200" cy="100" r="11" fill={B} />
      <circle cx="200" cy="100" r="22" stroke={G} strokeWidth=".9" />
      <circle cx="200" cy="100" r="36" stroke={G} strokeWidth=".7" opacity=".5" />
    </svg>
  );
}

/** Sanchita, Prarabdha and Kriyamana: three treatments of one visual language, joined by a gold thread. */
export function KarmaDimensions() {
  const { t } = useTranslation();
  const items = [
    { key: "sanchita", name: "Sanchita Karma", text: "Accumulated karma.", Art: ArtAccumulated, num: "I" },
    { key: "prarabdha", name: "Prarabdha Karma", text: "Karma unfolding in the present life.", Art: ArtUnfolding, num: "II" },
    { key: "kriyamana", name: "Kriyamana Karma", text: "Karma created through present actions.", Art: ArtCreating, num: "III" },
  ];
  return (
    <section className="ivk-wrap ivk-section ivk-dims" aria-labelledby="ivk-dims-h">
      <div className="ivk-center" data-rv>
        <p className="ivk-eyebrow">{t("innerVoice.journey.dimsEyebrow", { defaultValue: "Three Dimensions of Karma" })}</p>
        <h2 id="ivk-dims-h" className="sr-only">{t("innerVoice.journey.dimsEyebrow", { defaultValue: "Three Dimensions of Karma" })}</h2>
      </div>
      <div className="ivk-dim-list ivk-draw">
        {items.map(({ key, name, text, Art, num }) => (
          <article key={key} className={`ivk-dim ivk-dim-${key}`} data-rv>
            <span className="ivk-dim-num" aria-hidden="true">{num}</span>
            <div className="ivk-dim-copy">
              <h3>{t(`innerVoice.journey.${key}.name`, { defaultValue: name })}</h3>
              <p>{t(`innerVoice.journey.${key}.text`, { defaultValue: text })}</p>
            </div>
            <Art />
          </article>
        ))}
      </div>
    </section>
  );
}

export function KarmaBreak() {
  const { t } = useTranslation();
  return (
    <section className="ivk-break" aria-labelledby="ivk-break-h">
      <div className="ivk-wrap ivk-break-in" data-rv>
        <p className="ivk-break-eyebrow">{t("innerVoice.journey.breakEyebrow", { defaultValue: "Break the Pattern" })}</p>
        <h2 id="ivk-break-h">
          <span className="ivk-break-a">{t("innerVoice.journey.breakA", { defaultValue: "Your past may influence your path." })}</span>{" "}
          <span className="ivk-break-b">{t("innerVoice.journey.breakB", { defaultValue: "Your present shapes what comes next." })}</span>
        </h2>
        <a href="#iv-chat" className="ivk-cta">{t("innerVoice.journey.cta", { defaultValue: "Explore Your Karma" })} <span aria-hidden="true">→</span></a>
      </div>
    </section>
  );
}
