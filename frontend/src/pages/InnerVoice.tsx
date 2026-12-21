import { useEffect, useRef, useState } from "react";
import { KarmaBlueprintHead, KarmaBreak, KarmaConnected, KarmaDimensions, KarmaHero } from "@/features/innerVoice/KarmaJourney";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { useTranslation } from "react-i18next";
import AskDivyaSection from "@/features/guru/AskDivyaSection";
import FeatureFaq from "@/components/FeatureFaq";
import { FEATURES } from "@/data/featureCatalog";
import { useFeatureTitle } from "@/hooks/useFeatureTitle";
import KarmaBot from "@/components/karma/KarmaBot";
import DailyReadingCard from "@/components/karma/DailyReadingCard";
import { useAuthStore } from "@/store/authStore";
import { fetchInnerVoiceState, importLocalInnerVoice } from "@/lib/innerVoiceState";
import { localDateKey, type ScoreEntry } from "@/lib/karmaScore";



const CSS = `
*{box-sizing:border-box;margin:0;padding:0;}
.iv-app{min-height:100vh;background:linear-gradient(180deg,#FFF8F3 0%,#FAF1E1 55%,#F4E2C0 100%);color:#45232a;font-family:'DM Sans', system-ui, sans-serif;overflow-x:hidden;position:relative;}

/* ── STARFIELD ── */
.iv-canvas{position:fixed;inset:0;z-index:0;pointer-events:none;}

/* ── PAGE ── */
.iv-page{position:relative;z-index:1;}
.iv-deco{position:absolute;inset:0;overflow:hidden;pointer-events:none;}
.iv-glow{position:absolute;border-radius:50%;filter:blur(64px);}
.iv-ring{position:absolute;border-radius:50%;border:1px solid rgba(184,137,43,.2);}
.iv-container{width:100%;max-width:1440px;margin:0 auto;padding:0 48px;}
@media(max-width:768px){.iv-container{padding:0 20px;}}

/* ── HERO ── */
.iv-hero{padding:100px 48px 64px;text-align:center;}
@media(max-width:768px){.iv-hero{padding:92px 20px 48px;}}
.iv-hero-eyebrow{font-family:'DM Sans', system-ui, sans-serif;font-size:14px;letter-spacing:7px;color:#54202e;text-transform:uppercase;margin-bottom:22px;}
.iv-hero-om{font-size:60px;display:block;margin-bottom:22px;filter:drop-shadow(0 0 28px rgba(84, 32, 46,.65));}
.iv-hero-title{font-family:'DM Sans', system-ui, sans-serif;font-size:clamp(48px,8vw,80px);font-weight:900;line-height:1.0;margin-bottom:18px;background:linear-gradient(135deg,#54202e 0%,#54202e 50%,#54202e 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;letter-spacing:2px;}
.iv-hero-tagline{font-family:'DM Sans', system-ui, sans-serif;font-size:14px;letter-spacing:6px;color:#45232a;text-transform:uppercase;margin-bottom:26px;}
.iv-hero-sub{color:#45232a;font-style:italic;font-size:21px;line-height:1.8;max-width:640px;margin:0 auto 44px;}
.iv-karma-strip{display:flex;justify-content:center;gap:56px;flex-wrap:wrap;}
.iv-ks-item{text-align:center;}
.iv-ks-val{font-family:'DM Sans', system-ui, sans-serif;font-size:36px;color:#54202e;line-height:1;}
.iv-ks-lbl{font-family:'DM Sans', system-ui, sans-serif;font-size:13px;letter-spacing:3px;color:rgba(69, 35, 42,1);text-transform:uppercase;margin-top:7px;}

/* ── NAV GRID ── */
.iv-nav-section{padding:0 48px 80px;}
@media(max-width:768px){.iv-nav-section{padding:0 20px 60px;}}
.iv-nav-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:22px;max-width:1440px;margin:0 auto;}
@media(max-width:1100px){.iv-nav-grid{grid-template-columns:repeat(2,1fr);}}
@media(max-width:540px){.iv-nav-grid{grid-template-columns:1fr;}}
.iv-nav-card{background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:22px;padding:34px 28px;text-decoration:none;transition:all .35s;position:relative;overflow:hidden;display:block;}
.iv-nav-card:hover{transform:translateY(-6px);box-shadow:0 24px 64px rgba(84, 32, 46,0.2);}
.iv-nav-card.gold:hover{border-color:rgba(84, 32, 46,.5);background:rgba(84, 32, 46,.05);}
.iv-nav-card.purple:hover{border-color:rgba(84, 32, 46,.45);background:rgba(84, 32, 46,.05);}
.iv-nav-card.cyan:hover{border-color:rgba(84, 32, 46,.4);background:rgba(84, 32, 46,.04);}
.iv-nav-card.rose:hover{border-color:rgba(84, 32, 46,.4);background:rgba(84, 32, 46,.04);}
.iv-nc-icon{font-size:40px;margin-bottom:18px;display:block;}
.iv-nc-tag{font-family:'DM Sans', system-ui, sans-serif;font-size:13px;letter-spacing:3px;text-transform:uppercase;margin-bottom:10px;}
.gold .iv-nc-tag{color:#45232a;}
.purple .iv-nc-tag{color:rgba(69, 35, 42,1);}
.cyan .iv-nc-tag{color:rgba(69, 35, 42,1);}
.rose .iv-nc-tag{color:rgba(69, 35, 42,1);}
.iv-nc-name{font-family:'DM Sans', system-ui, sans-serif;font-size:23px;color:#45232a;margin-bottom:12px;}
.iv-nc-desc{font-size:17px;color:rgba(69, 35, 42,1);line-height:1.68;font-style:italic;}
.iv-nc-arrow{position:absolute;top:28px;right:28px;color:rgba(69, 35, 42,0.75);font-size:22px;transition:transform .3s,color .3s;}
.iv-nav-card:hover .iv-nc-arrow{transform:translateX(5px);color:#54202e;}

/* ── DIAGNOSIS SECTION ── */
.iv-diag-section{background:#FFF8F3;border-top:1px solid rgba(84, 32, 46,.12);border-bottom:1px solid rgba(84, 32, 46,.12);padding:80px 48px;}
@media(max-width:768px){.iv-diag-section{padding:60px 20px;}}
.iv-diag-inner{max-width:1440px;margin:0 auto;display:grid;grid-template-columns:1fr 1fr;gap:72px;align-items:start;}
@media(max-width:960px){.iv-diag-inner{grid-template-columns:1fr;gap:44px;}}

.iv-diag-heading{font-family:'DM Sans', system-ui, sans-serif;font-size:clamp(32px,4.5vw,50px);color:#54202e;line-height:1.15;margin-bottom:18px;}
.iv-diag-sub{font-size:20px;color:rgba(69, 35, 42,0.93);font-style:italic;line-height:1.78;margin-bottom:36px;}
.iv-diag-hints{display:flex;flex-direction:column;gap:14px;}

/* CLICKABLE hint cards */
.iv-hint{display:flex;align-items:center;gap:16px;padding:18px 22px;background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:16px;cursor:pointer;transition:all .3s;}
.iv-hint:hover{background:rgba(84, 32, 46,.1);border-color:rgba(84, 32, 46,.45);transform:translateX(6px);}
.iv-hint-icon{font-size:24px;flex-shrink:0;}
.iv-hint-txt{font-size:18px;color:#45232a;line-height:1.55;}
.iv-hint:hover .iv-hint-txt{color:#45232a;}

/* Input card */
.iv-input-card{background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:24px;padding:38px;}
.iv-voice-row{display:flex;gap:12px;margin-bottom:20px;align-items:center;}
.iv-voice-btn{background:rgba(84, 32, 46,.09);border:1px solid rgba(84, 32, 46,.28);border-radius:10px;padding:11px 20px;color:#54202e;font-family:'DM Sans', system-ui, sans-serif;font-size:13px;letter-spacing:2px;cursor:pointer;transition:all .3s;display:flex;align-items:center;gap:8px;}
.iv-voice-btn:hover{background:rgba(84, 32, 46,0.08);}
.iv-voice-btn.listening{background:rgba(84, 32, 46,.14);border-color:rgba(84, 32, 46,.45);color:#54202e;animation:pulse-anim 1s ease-in-out infinite;}
@keyframes pulse-anim{0%,100%{opacity:1;}50%{opacity:.4;}}
.iv-char{font-family:'DM Sans', system-ui, sans-serif;font-size:13px;color:#45232a;margin-left:auto;}
.iv-textarea{width:100%;background:rgba(84, 32, 46,0.05);border:1px solid rgba(84, 32, 46,0.1);border-radius:16px;padding:22px;color:#45232a;font-family:'DM Sans', system-ui, sans-serif;font-size:21px;line-height:1.75;resize:vertical;min-height:170px;outline:none;transition:border .3s;}
.iv-textarea:focus{border-color:#54202e;box-shadow:0 0 0 3px rgba(84, 32, 46,.12);}
.iv-textarea::placeholder{color:#45232a;font-style:italic;}
.iv-submit-btn{width:100%;background:#54202e;color:#FCEAE1;border:none;border-radius:14px;padding:20px;font-family:'DM Sans', system-ui, sans-serif;font-size:15px;letter-spacing:4px;text-transform:uppercase;cursor:pointer;font-weight:700;transition:all .3s;margin-top:20px;}
.iv-submit-btn:hover:not(:disabled){transform:translateY(-3px);box-shadow:0 14px 44px rgba(84, 32, 46,.45);}
.iv-submit-btn:disabled{opacity:.55;cursor:not-allowed;}
.iv-loading{text-align:center;padding:52px 0;}
.iv-loader{width:58px;height:58px;border:2px solid rgba(84, 32, 46,.15);border-top-color:#54202e;border-radius:50%;animation:iv-spin 1s linear infinite;margin:0 auto 20px;}
@keyframes iv-spin{to{transform:rotate(360deg);}}
.iv-loading-text{font-family:'DM Sans', system-ui, sans-serif;font-size:14px;letter-spacing:4px;color:#45232a;text-transform:uppercase;}
.iv-err{background:rgba(84, 32, 46,.08);border:1px solid rgba(84, 32, 46,.25);border-radius:12px;padding:16px;color:#54202e;font-family:'DM Sans', system-ui, sans-serif;font-size:14px;text-align:center;margin-top:18px;}

/* ── REPORT ── */
.iv-report-wrap{background:#FFF8F3;border-top:1px solid rgba(84, 32, 46,.14);}
.iv-report{max-width:1440px;margin:0 auto;padding:80px 48px 110px;}
@media(max-width:768px){.iv-report{padding:50px 20px 80px;}}
.iv-report-anim{animation:report-in .9s ease-out;}
@keyframes report-in{from{opacity:0;transform:translateY(28px);}to{opacity:1;transform:translateY(0);}}

/* Report header */
.iv-report-hdr{display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:18px;margin-bottom:52px;padding-bottom:32px;border-bottom:1px solid rgba(84, 32, 46,.15);}
.iv-report-title{font-family:'DM Sans', system-ui, sans-serif;font-size:clamp(30px,4vw,44px);color:#54202e;}
.iv-report-title span{display:block;font-size:16px;font-family:'DM Sans', system-ui, sans-serif;letter-spacing:3px;color:#45232a;text-transform:uppercase;margin-top:8px;font-weight:400;}
.iv-report-badges{display:flex;gap:10px;flex-wrap:wrap;align-items:center;}
.iv-badge{display:inline-flex;align-items:center;border-radius:50px;padding:7px 20px;font-family:'DM Sans', system-ui, sans-serif;font-size:12px;letter-spacing:2px;text-transform:uppercase;}
.iv-badge.karma-type{background:rgba(84, 32, 46,.13);border:1px solid rgba(84, 32, 46,.38);color:#54202e;}
.iv-badge.sev-gentle{background:rgba(84, 32, 46,.08);border:1px solid rgba(84, 32, 46,.3);color:#54202e;}
.iv-badge.sev-significant{background:rgba(84, 32, 46,.1);border:1px solid rgba(84, 32, 46,.32);color:#54202e;}
.iv-badge.sev-deep{background:rgba(84, 32, 46,.1);border:1px solid rgba(84, 32, 46,.32);color:#54202e;}
.iv-badge.sev-breakthrough{background:rgba(84, 32, 46,.12);border:1px solid rgba(84, 32, 46,.42);color:#54202e;}

/* Grid layouts */
.iv-row{display:grid;gap:22px;margin-bottom:22px;}
.iv-row-2{grid-template-columns:1fr 1fr;}
.iv-row-3{grid-template-columns:1fr 1fr 1fr;}
@media(max-width:900px){.iv-row-2,.iv-row-3{grid-template-columns:1fr;}}

/* Cards */
.iv-card{background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:22px;padding:32px 34px;}
.iv-card.gold-card{background:rgba(84, 32, 46,.04);border-color:rgba(84, 32, 46,.22);}
.iv-card.purple-card{background:rgba(84, 32, 46,.05);border-color:rgba(84, 32, 46,.22);}
.iv-card.cyan-card{background:rgba(84, 32, 46,.04);border-color:rgba(84, 32, 46,.2);}
.iv-card.dark-card{background:#FFF8F3;border-color:rgba(84, 32, 46,0.2);}
.iv-card-lbl{font-family:'DM Sans', system-ui, sans-serif;font-size:13px;letter-spacing:4px;color:#45232a;text-transform:uppercase;margin-bottom:20px;display:block;}
.iv-card-title{font-family:'DM Sans', system-ui, sans-serif;font-size:24px;color:#54202e;margin-bottom:10px;}
.iv-card-body{font-size:19px;line-height:1.8;color:rgba(69, 35, 42,1);}
.iv-card-body.italic{font-style:italic;}
.iv-card-body.gold{color:#54202e;}

/* Karma Snapshot */
.iv-snap-scores{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:22px;}
.iv-score-item{}
.iv-score-lbl{font-family:'DM Sans', system-ui, sans-serif;font-size:13px;letter-spacing:2px;color:rgba(69, 35, 42,1);text-transform:uppercase;margin-bottom:9px;}
.iv-score-track{background:rgba(84, 32, 46,0.2);border-radius:50px;height:9px;overflow:hidden;margin-bottom:5px;}
.iv-score-fill{height:100%;border-radius:50px;}
.iv-score-pct{font-family:'DM Sans', system-ui, sans-serif;font-size:13px;color:#45232a;text-align:right;}
.iv-debt-row{display:flex;align-items:center;justify-content:space-between;padding:15px 20px;background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:14px;}
.iv-debt-lbl{font-family:'DM Sans', system-ui, sans-serif;font-size:13px;letter-spacing:2px;color:#45232a;text-transform:uppercase;}
.iv-debt-val{font-family:'DM Sans', system-ui, sans-serif;font-size:14px;font-weight:700;letter-spacing:2px;}
.debt-Low{color:#54202e;}
.debt-Medium{color:#54202e;}
.debt-High{color:#54202e;}
.iv-cycle{display:inline-block;background:rgba(84, 32, 46,.13);border:1px solid rgba(84, 32, 46,.32);border-radius:50px;padding:7px 18px;font-family:'DM Sans', system-ui, sans-serif;font-size:12px;letter-spacing:2px;color:#54202e;margin-top:16px;}

/* Timeline */
.iv-tl{display:flex;flex-direction:column;}
.iv-tl-item{display:flex;gap:20px;position:relative;}
.iv-tl-line{position:absolute;left:19px;top:44px;bottom:0;width:1px;background:linear-gradient(to bottom,rgba(84, 32, 46,0.08),transparent);}
.iv-tl-dot{width:40px;height:40px;border-radius:50%;border:1.5px solid rgba(84, 32, 46,.45);background:rgba(84, 32, 46,.08);display:flex;align-items:center;justify-content:center;font-size:17px;flex-shrink:0;margin-top:3px;}
.iv-tl-body{flex:1;padding-bottom:30px;}
.iv-tl-lbl{font-family:'DM Sans', system-ui, sans-serif;font-size:13px;letter-spacing:3px;color:#45232a;text-transform:uppercase;margin-bottom:9px;}
.iv-tl-txt{font-size:19px;line-height:1.78;color:#45232a;}

/* Soul lessons */
.iv-lessons{display:flex;flex-direction:column;gap:15px;}
.iv-lesson{display:flex;gap:22px;align-items:flex-start;padding:22px 26px;background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:16px;transition:border .3s;}
.iv-lesson:hover{border-color:rgba(84, 32, 46,.3);}
.iv-lesson-num{font-family:'DM Sans', system-ui, sans-serif;font-size:32px;color:rgba(69, 35, 42,0.75);flex-shrink:0;line-height:1;min-width:44px;}
.iv-lesson-txt{font-size:19px;line-height:1.75;color:#45232a;padding-top:5px;}

/* Remedies */
.iv-rem-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:16px;}
.iv-rem-card{background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:18px;padding:26px 22px;transition:all .3s;}
.iv-rem-card:hover{border-color:rgba(84, 32, 46,.35);transform:translateY(-4px);background:rgba(84, 32, 46,.04);}
.iv-rem-icon{font-size:32px;margin-bottom:14px;display:block;}
.iv-rem-type{font-family:'DM Sans', system-ui, sans-serif;font-size:13px;letter-spacing:2px;color:#45232a;text-transform:uppercase;margin-bottom:8px;}
.iv-rem-txt{font-size:18px;line-height:1.68;color:#45232a;}

/* Weekly plan */
.iv-week{display:flex;flex-direction:column;gap:13px;}
.iv-week-item{display:flex;align-items:flex-start;gap:16px;padding:17px 22px;background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:14px;}
.iv-week-check{width:24px;height:24px;border-radius:50%;border:1px solid rgba(84, 32, 46,.38);background:rgba(84, 32, 46,.08);display:flex;align-items:center;justify-content:center;flex-shrink:0;color:#54202e;font-size:12px;margin-top:3px;}
.iv-week-txt{font-size:19px;line-height:1.65;color:#45232a;}

/* Planets */
.iv-planets{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:15px;}
.iv-planet-card{background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:18px;padding:24px 20px;text-align:center;}
.iv-planet-name{font-family:'DM Sans', system-ui, sans-serif;font-size:20px;color:#45232a;margin-bottom:10px;}
.iv-planet-inf{font-family:'DM Sans', system-ui, sans-serif;font-size:12px;letter-spacing:2px;border-radius:50px;padding:5px 16px;margin:0 auto 12px;display:inline-block;}
.inf-Strong{background:rgba(84, 32, 46,.1);border:1px solid rgba(84, 32, 46,.32);color:#54202e;}
.inf-Moderate{background:rgba(84, 32, 46,.1);border:1px solid rgba(84, 32, 46,.3);color:#54202e;}
.inf-Challenging{background:rgba(84, 32, 46,.1);border:1px solid rgba(84, 32, 46,.3);color:#54202e;}
.iv-planet-note{font-size:16px;color:#45232a;line-height:1.62;font-style:italic;}

/* Sacred quote */
.iv-quote{background:linear-gradient(135deg,rgba(84, 32, 46,.08),rgba(84, 32, 46,.07));border:1px solid rgba(84, 32, 46,.2);border-radius:24px;padding:56px 52px;text-align:center;position:relative;overflow:hidden;margin-bottom:22px;}
@media(max-width:768px){.iv-quote{padding:40px 28px;}}
.iv-quote-deco{position:absolute;font-family:serif;font-size:160px;color:rgba(69, 35, 42,0.75);line-height:1;user-select:none;}
.iv-quote-deco.l{left:12px;top:-10px;}
.iv-quote-deco.r{right:12px;bottom:-30px;}
.iv-quote-lbl{font-family:'DM Sans', system-ui, sans-serif;font-size:13px;letter-spacing:5px;color:rgba(69, 35, 42,1);text-transform:uppercase;margin-bottom:24px;}
.iv-quote-txt{font-family:'DM Sans', system-ui, sans-serif;font-size:clamp(20px,3vw,32px);color:#54202e;line-height:1.65;position:relative;z-index:1;}

.iv-nav-card{background:#FFF8F3;border:1px solid rgba(185, 111, 88,.45);box-shadow:0 10px 26px -20px rgba(84, 32, 46,.5);}
.iv-nav-card:hover{border-color:#B96F58;background:#FBF1DF;}
.iv-nc-tag{font-size:11px;letter-spacing:2px;min-height:2.6em;display:flex;align-items:flex-end;color:#805B58 !important;}
.iv-nc-desc{font-size:15px;}

/* Reset */
.iv-reset-btn{width:100%;background:transparent;border:1px solid rgba(84, 32, 46,.28);border-radius:14px;padding:18px;color:#45232a;font-family:'DM Sans', system-ui, sans-serif;font-size:14px;letter-spacing:3px;text-transform:uppercase;cursor:pointer;transition:all .3s;}
.iv-reset-btn:hover{background:rgba(84, 32, 46,.08);color:#54202e;border-color:rgba(84, 32, 46,.5);}
`;

export default function InnerVoice() {
  const { t } = useTranslation();
  useFeatureTitle(FEATURES.karma);
  const [lastThought, setLastThought] = useState("");
  const revealRef = useRef<HTMLDivElement>(null);
  useScrollReveal(revealRef, "[data-rv]", []);

  useEffect(() => {
    const el = document.createElement("style");
    el.textContent = CSS;
    document.head.appendChild(el);
    return () => { document.head.removeChild(el); };
  }, []);

  // Saved Karma scores come from the server (copied up from this browser once, if an older version kept them here).
  const signedIn = useAuthStore((s) => s.isAuthenticated);
  const [karmaHistory, setKarmaHistory] = useState<ScoreEntry[]>([]);
  useEffect(() => {
    if (!signedIn) { setKarmaHistory([]); return; }
    let live = true;
    importLocalInnerVoice()
      .then(() => fetchInnerVoiceState(localDateKey()))
      .then((s) => live && setKarmaHistory(s.history))
      .catch(() => {});
    return () => { live = false; };
  }, [signedIn]);
  const latestScore = karmaHistory[0]?.composite ?? null;

  return (
    <div className="iv-app ivk" ref={revealRef}>
      <style>{CSS}</style>
      <div className="iv-page">
        <KarmaHero latestScore={latestScore} daysSaved={karmaHistory.length} scoreLabel={t("features.karma-score.name", { defaultValue: FEATURES.karmaScore.name })} daysLabel={t("innerVoice.page.daysSaved")} />

        <KarmaConnected />
        <figure className="ivk-wrap ivk-center" data-testid="inner-voice-quote" data-rv style={{ marginTop: 4 }}>
          <blockquote className="ivk-sub" style={{ fontFamily: "'Playfair Display', Georgia, serif", fontStyle: "italic", color: "#6F2038", fontSize: "clamp(18px,1rem + .6vw,24px)", maxWidth: 680, margin: "0 auto" }}>{t("innerVoice.page.quote")}</blockquote>
        </figure>

        {/* The existing Daily Reading (calculated Panchang, one stored verse, a focus for the day): signed-in members only, as before */}
        {signedIn && (
          <section className="ivk-wrap ivk-section" aria-label={t("innerVoice.daily.title")}>
            <DailyReadingCard />
          </section>
        )}

        {/* The existing Know Your Karma experience (chat, calendar, suggestions, voice, verse): behaviour unchanged, restyled by .ivk-chat */}
        <section id="iv-chat" className="ivk-wrap ivk-section" style={{ scrollMarginTop: 96 }}>
          <KarmaBlueprintHead />
          <div className="ivk-chat">
            <KarmaBot onAnswered={setLastThought} />
            {lastThought && (
              <div className="mx-auto mt-6 max-w-3xl">
                <AskDivyaSection feature="karma" context={`Latest Know Your Karma thought and action: ${lastThought}`} />
              </div>
            )}
          </div>
        </section>

        <KarmaDimensions />
        <KarmaBreak />

        <div className="ivk-faq">
          <FeatureFaq feature="karma" />
        </div>
      </div>
    </div>
  );
}
