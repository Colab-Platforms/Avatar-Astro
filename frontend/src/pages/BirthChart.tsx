import { useState, useEffect, useRef, useCallback, type CSSProperties } from "react";
import { FEATURES } from "@/data/featureCatalog";
import { useFeatureTitle } from "@/hooks/useFeatureTitle";
import AskDivyaSection from "@/features/guru/AskDivyaSection";
import { kundaliContext } from "@/features/guru/contexts";
import LocationPicker from "@/features/ratna/LocationPicker";
import { usePrefill } from "@/features/profile/usePrefill";
import { toPlaceResult } from "@/features/profile/profile";
import "@/features/ratna/ratna.css";
import { kundaliApi } from "@/features/kundali/api";
import type { AyanamsaMode } from "@/features/kundali/types";
import KundaliPanels from "@/features/kundali/KundaliPanels";
import KundaliGuide from "@/features/kundali/KundaliGuide";
import KundaliSummary from "@/features/kundali/KundaliSummary";
import KundaliAiReading from "@/features/kundali/KundaliAiReading";
import KundaliGrowthGuide from "@/features/kundali/KundaliGrowthGuide";
import FullScreenLoader from "@/components/Loader/FullScreenLoader";
import { useBackOverride } from "../context/NavigationContext";
import { Link } from "react-router-dom";
import { zodiacSigns } from "@/data/zodiacData";
import BirthChartEducation from "@/components/BirthChartEducation";
import { Calendar, MapPin, Heart, Star, Target, Compass } from "lucide-react";
import loveInsightImg from "@/assets/insights/love.png";
import careerInsightImg from "@/assets/insights/career.png";
import moneyInsightImg from "@/assets/insights/money.png";
import healthInsightImg from "@/assets/insights/health.png";
import spiritualityInsightImg from "@/assets/insights/spirituality.png";
import zodiacAries from "@/assets/zodiac-gold/aries.png";
import zodiacTaurus from "@/assets/zodiac-gold/taurus.png";
import zodiacGemini from "@/assets/zodiac-gold/gemini.png";
import zodiacCancer from "@/assets/zodiac-gold/cancer.png";
import zodiacLeo from "@/assets/zodiac-gold/leo.png";
import zodiacVirgo from "@/assets/zodiac-gold/virgo.png";
import zodiacLibra from "@/assets/zodiac-gold/libra.png";
import zodiacScorpio from "@/assets/zodiac-gold/scorpio.png";
import zodiacSagittarius from "@/assets/zodiac-gold/sagittarius.png";
import zodiacCapricorn from "@/assets/zodiac-gold/capricorn.png";
import zodiacAquarius from "@/assets/zodiac-gold/aquarius.png";
import zodiacPisces from "@/assets/zodiac-gold/pisces.png";
import { requireSignIn } from "@/lib/authedFetch";
import { cleanNameInput, isValidName, NAME_FORMAT_MESSAGE } from "@/lib/inputRules";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { useGlossary } from "@/i18n/glossary";
import { useZodiacText } from "@/data/zodiacData";

// ── Google Fonts ─────────────────────────────────────────────────────────────

// ── CSS ───────────────────────────────────────────────────────────────────────
const css = `
:root {
  --void:#F5E9D6; --deep:#FBF5EC; --glass:rgba(89,34,9,0.05);
  --gb:rgba(89,34,9,0.05); --gold:#f5c518; --gold2:#ffaa00;
  --pur:#592209; --pink:#E58A45; --cyan:#461B07; --green:#2F6B3A;
  --fd:Cinzel, Georgia, serif; --fb:'DM Sans', system-ui, sans-serif; --fm:'DM Sans', system-ui, sans-serif;
}
*{box-sizing:border-box;margin:0;padding:0;}
.bc-app{min-height:100vh;background:var(--void);color:#301607;font-family:var(--fb);font-size:17px;overflow-x:hidden;position:relative;}

/* Stars */
.sf{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden;}
.st{position:absolute;border-radius:50%;background:rgba(89,34,9,0.25);animation:twk var(--d) ease-in-out infinite;animation-delay:var(--dl);opacity:var(--op);}
@keyframes twk{0%,100%{opacity:var(--op);transform:scale(1);}50%{opacity:.05;transform:scale(.4);}}

/* Nebula */
.nb{position:fixed;border-radius:50%;filter:blur(90px);pointer-events:none;z-index:0;animation:drft var(--nd,20s) ease-in-out infinite alternate;}
@keyframes drft{from{transform:translate(0,0) scale(1);}to{transform:translate(30px,25px) scale(1.08);}}

.content{position:relative;z-index:1;}

/* ── FORM ── */
.form-wrap{max-width:600px;margin:0 auto;padding:60px 20px 80px;}
.form-head{text-align:center;margin-bottom:48px;}
.form-tag{font-family:var(--fm);font-size:10px;letter-spacing:6px;color:var(--cyan);text-transform:uppercase;margin-bottom:14px;}
.form-h1{font-family:var(--fd);font-size:clamp(20px,4vw,40px);font-weight:900;color:var(--gold);line-height:1.2;margin-bottom:10px;text-shadow:0 0 40px rgba(229,138,69,.4);}
.form-sub{color:#592209;font-style:italic;font-size:16px;}

.f-card{background:var(--glass);border:1px solid var(--gb);border-radius:20px;padding:32px 28px;backdrop-filter:blur(16px);}
.f-field{margin-bottom:20px;}
.f-label{font-family:var(--fm);font-size:10px;letter-spacing:3px;color:#592209;text-transform:uppercase;display:block;margin-bottom:8px;}
.f-input{width:100%;background:#FBF5EC;border:1px solid rgba(89,34,9,0.05);border-bottom:2px solid rgba(89,34,9,.5);border-radius:10px;padding:14px 18px;color:#301607;font-family:'DM Sans', system-ui, sans-serif;font-size:16px;outline:none;transition:border .3s,box-shadow .3s;}
.f-input:focus{border-color:#592209;box-shadow:0 0 0 3px rgba(89,34,9,.15);}
.f-input::placeholder{color:rgba(48,22,7,0.72);}
.f-input option{background:#FBF5EC;}
.drow{display:grid;grid-template-columns:2fr 2fr 3fr;gap:8px;}
.trow{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;}
.f-hint{font-size:13px;color:rgba(48,22,7,0.75);margin-top:5px;font-style:italic;}

/* Name input */
.name-row{display:grid;grid-template-columns:1fr 1fr;gap:12px;}
@media(max-width:500px){.name-row,.drow,.trow{grid-template-columns:1fr;}}

/* Place autocomplete */
.pl-wrap{position:relative;}
.pl-drop{position:absolute;top:calc(100% + 6px);left:0;right:0;background:#FBF5EC;border:1px solid rgba(89,34,9,.4);border-radius:10px;z-index:100;overflow:hidden;box-shadow:0 20px 60px rgba(89,34,9,0.2);}
.pl-item{padding:10px 14px;cursor:pointer;font-size:15px;transition:background .2s;border-bottom:1px solid rgba(89,34,9,0.2);}
.pl-item:hover{background:rgba(89,34,9,.2);}
.pl-item small{display:block;font-size:11px;color:#592209;margin-top:2px;font-family:var(--fm);}

/* Generate btn */
.gen-btn{width:100%;margin-top:8px;padding:18px;background:linear-gradient(135deg,var(--gold),var(--gold2));border:none;border-radius:12px;color:#F5E9D6;font-family:var(--fd);font-size:13px;letter-spacing:2px;font-weight:700;cursor:pointer;text-transform:uppercase;transition:transform .2s,box-shadow .3s;position:relative;overflow:hidden;}
.gen-btn:hover{transform:translateY(-2px);box-shadow:0 20px 60px rgba(229,138,69,.35);}
.gen-btn:active{transform:translateY(0);}
.err-box{background:rgba(89,34,9,.1);border:1px solid rgba(89,34,9,.3);border-radius:10px;padding:12px 16px;color:#592209;font-family:var(--fm);font-size:12px;letter-spacing:1px;margin-bottom:16px;text-align:center;}

/* ── LOADING ── */
.load-screen{position:fixed;inset:0;background:var(--void);z-index:300;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:36px;}
.load-cosmos{width:240px;height:240px;position:relative;}
.orb{position:absolute;border-radius:50%;border:1.5px solid transparent;animation:spin linear infinite;}
.orb:nth-child(1){inset:0;   border-color:rgba(89,34,9,.8); box-shadow:0 0 8px rgba(89,34,9,.55),0 0 18px rgba(89,34,9,.3);animation-duration:22s;}
.orb:nth-child(2){inset:28px;border-color:rgba(89,34,9,.7);  box-shadow:0 0 8px rgba(89,34,9,.55),0 0 18px rgba(89,34,9,.3);animation-duration:15s;animation-direction:reverse;}
.orb:nth-child(3){inset:62px;border-color:rgba(89,34,9,.75);  box-shadow:0 0 8px rgba(89,34,9,.6), 0 0 18px rgba(89,34,9,.32);animation-duration:9s;}
.orb:nth-child(4){inset:98px;border-color:rgba(229,138,69,.7);   box-shadow:0 0 8px rgba(229,138,69,.55),0 0 18px rgba(229,138,69,.3);animation-duration:5s;animation-direction:reverse;}
.orb-dot{position:absolute;width:9px;height:9px;border-radius:50%;top:-4.5px;left:50%;transform:translateX(-50%);box-shadow:0 0 6px currentColor,0 0 14px currentColor,0 0 26px currentColor;}
@keyframes spin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
.orb-core{position:absolute;inset:106px;border-radius:50%;background:radial-gradient(circle at 36% 34%,#ffffff 0%,#fff6d0 14%,#E58A45 42%,#E58A45 72%,#E58A45 100%);animation:pglow 2s ease-in-out infinite;z-index:2;}
.orb-core::after{content:'';position:absolute;inset:-90%;border-radius:50%;background:linear-gradient(to right,transparent 0%,rgba(255,246,208,.85) 49.3%,rgba(255,246,208,.85) 50.7%,transparent 100%),linear-gradient(to bottom,transparent 0%,rgba(255,246,208,.85) 49.3%,rgba(255,246,208,.85) 50.7%,transparent 100%);mix-blend-mode:screen;-webkit-mask-image:radial-gradient(circle,black 12%,transparent 62%);mask-image:radial-gradient(circle,black 12%,transparent 62%);pointer-events:none;animation:flare-spin 24s linear infinite;}
@keyframes flare-spin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
@keyframes pglow{0%,100%{box-shadow:0 0 8px 2px rgba(229,138,69,.6),0 0 20px 6px rgba(229,138,69,.35),0 0 44px 14px rgba(229,138,69,.18);opacity:.9;}50%{box-shadow:0 0 12px 3px rgba(229,138,69,.8),0 0 30px 10px rgba(229,138,69,.5),0 0 60px 20px rgba(229,138,69,.28);opacity:1;}}
.load-steps{display:flex;flex-direction:column;gap:10px;text-align:center;}
.load-step{font-family:var(--fm);font-size:11px;letter-spacing:2px;color:rgba(48,22,7,0.75);transition:color .5s;display:flex;align-items:center;gap:10px;justify-content:center;}
.load-step.active{color:var(--cyan);text-shadow:0 0 20px var(--cyan);}
.load-step.done{color:var(--gold);}
.ls-dot{width:5px;height:5px;border-radius:50%;background:currentColor;flex-shrink:0;}
.load-name{font-family:var(--fd);font-size:clamp(14px,3vw,24px);color:var(--gold);text-align:center;opacity:.7;letter-spacing:2px;}

/* ── RESULTS ── */
.results{max-width:1000px;margin:0 auto;padding:20px 20px 100px;}

/* Section heading */
.s-head{font-family:var(--fd);font-size:11px;letter-spacing:4px;color:var(--cyan);text-transform:uppercase;margin-bottom:20px;display:flex;align-items:center;gap:12px;}
.s-head::after{content:'';flex:1;height:1px;background:linear-gradient(to right,rgba(89,34,9,.3),transparent);}
.s-space{margin-bottom:48px;}

/* Life purpose reveal */
.purpose-hero{text-align:center;padding:60px 20px;background:radial-gradient(ellipse at center,rgba(229,138,69,.08) 0%,transparent 70%);border-radius:24px;border:1px solid rgba(229,138,69,.12);margin-bottom:48px;}
.purpose-tag{font-family:var(--fm);font-size:10px;letter-spacing:5px;color:var(--gold);text-transform:uppercase;margin-bottom:20px;}
.purpose-statement{font-family:var(--fd);font-size:clamp(16px,2.5vw,26px);color:#301607;line-height:1.5;max-width:600px;margin:0 auto;text-shadow:0 0 40px rgba(229,138,69,.3);}

/* Soul archetype cards */
.arch-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px;margin-bottom:48px;}
.arch-card{background:var(--glass);border:1px solid var(--gb);border-radius:16px;padding:20px 14px;text-align:center;backdrop-filter:blur(12px);transition:transform .2s,border-color .3s,box-shadow .3s;cursor:default;animation:fadeUp .6s ease both;}
.arch-card:hover{transform:translateY(-6px);border-color:rgba(229,138,69,.4);box-shadow:0 20px 50px rgba(229,138,69,.15);}
@keyframes fadeUp{from{opacity:0;transform:translateY(20px);}to{opacity:1;transform:translateY(0);}}
.arch-icon{font-size:32px;margin-bottom:10px;}
.arch-name{font-family:var(--fd);font-size:11px;letter-spacing:1px;color:var(--gold);}
.arch-desc{font-size:12px;color:#592209;margin-top:5px;font-style:italic;}

/* Cosmic DNA */
.dna-wrap{background:var(--glass);border:1px solid var(--gb);border-radius:20px;padding:28px;backdrop-filter:blur(12px);margin-bottom:48px;}
.dna-row{display:flex;align-items:center;gap:14px;margin-bottom:16px;}
.dna-label{font-family:var(--fm);font-size:11px;letter-spacing:2px;color:#592209;width:110px;flex-shrink:0;text-transform:uppercase;}
.dna-bar{flex:1;height:8px;background:rgba(89,34,9,0.2);border-radius:4px;overflow:hidden;}
.dna-fill{height:100%;border-radius:4px;background:var(--bc,linear-gradient(to right,var(--pur),var(--cyan)));transition:width 2s cubic-bezier(.4,0,.2,1);width:0;}
.dna-fill.go{width:var(--tw,0%);}
.dna-val{font-family:var(--fm);font-size:13px;font-weight:700;color:var(--gold);width:40px;text-align:right;}

/* Cards grid */
.cards-2{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:48px;}
.cards-3{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:16px;margin-bottom:48px;}
@media(max-width:600px){.cards-2{grid-template-columns:1fr;}}
.r-card{background:var(--glass);border:1px solid var(--gb);border-radius:16px;padding:22px;backdrop-filter:blur(12px);transition:transform .2s,border-color .3s;}
.r-card:hover{transform:translateY(-3px);border-color:rgba(89,34,9,0.2);}
.r-card-icon{font-size:26px;margin-bottom:10px;}
.r-card-title{font-family:var(--fd);font-size:11px;letter-spacing:2px;color:var(--gold);margin-bottom:8px;text-transform:uppercase;}
.r-card-val{font-size:20px;color:#301607;font-weight:600;margin-bottom:6px;}
.r-card-desc{font-size:14px;color:#592209;font-style:italic;line-height:1.5;}

/* Superpowers */
.powers-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;margin-bottom:48px;}
.power-card{background:linear-gradient(135deg,rgba(229,138,69,.07),rgba(89,34,9,.06));border:1px solid rgba(229,138,69,.18);border-radius:14px;padding:18px;animation:fadeUp .5s ease both;transition:transform .2s;}
.power-card:hover{transform:translateY(-4px);}
.power-icon{font-size:24px;margin-bottom:8px;}
.power-name{font-family:var(--fd);font-size:11px;letter-spacing:1px;color:var(--green);margin-bottom:5px;}
.power-desc{font-size:13px;color:#592209;font-style:italic;}

/* Shadow side */
.shadow-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;margin-bottom:48px;}
.shadow-card{background:linear-gradient(135deg,rgba(89,34,9,.07),rgba(89,34,9,.05));border:1px solid rgba(89,34,9,.2);border-radius:14px;padding:18px;transition:transform .2s;}
.shadow-card:hover{transform:translateY(-4px);}
.shadow-icon{font-size:22px;margin-bottom:8px;}
.shadow-name{font-family:var(--fd);font-size:11px;letter-spacing:1px;color:#592209;margin-bottom:4px;}
.shadow-tip{font-size:13px;color:#592209;font-style:italic;}

/* Timeline */
.tl-wrap{position:relative;padding:10px 0 10px 32px;margin-bottom:48px;}
.tl-wrap::before{content:'';position:absolute;left:10px;top:0;bottom:0;width:2px;background:linear-gradient(to bottom,var(--gold),var(--pink),var(--cyan));}
.tl-item{position:relative;margin-bottom:24px;padding-left:18px;}
.tl-dot2{position:absolute;left:-26px;top:8px;width:14px;height:14px;border-radius:50%;background:var(--dc,var(--gold));border:2px solid var(--void);box-shadow:0 0 14px var(--dc,var(--gold));}
.tl-phase{font-family:var(--fm);font-size:10px;letter-spacing:3px;color:var(--dc,var(--gold));text-transform:uppercase;margin-bottom:4px;}
.tl-range{font-family:var(--fd);font-size:14px;color:#301607;margin-bottom:3px;}
.tl-desc{font-size:14px;color:#592209;font-style:italic;line-height:1.5;}

/* Planet dashboard */
.planet-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:12px;margin-bottom:20px;}
.p-item{background:var(--glass);border:1px solid var(--gb);border-radius:14px;padding:16px 10px;text-align:center;cursor:pointer;transition:transform .2s,border-color .3s,box-shadow .3s;}
.p-item:hover,.p-item.sel{transform:translateY(-4px);border-color:var(--gold);box-shadow:0 0 30px rgba(229,138,69,.2);}
.p-sym{font-size:30px;margin-bottom:6px;}
.p-name{font-family:var(--fm);font-size:9px;letter-spacing:2px;color:#592209;text-transform:uppercase;margin-bottom:5px;}
.p-score{font-family:var(--fd);font-size:15px;color:var(--gold);}
.p-panel{background:linear-gradient(135deg,rgba(89,34,9,.1),rgba(89,34,9,.06));border:1px solid rgba(89,34,9,.25);border-radius:16px;padding:24px;margin-bottom:48px;animation:fadeUp .4s ease;}
.p-panel-title{font-family:var(--fd);font-size:16px;color:var(--gold);margin-bottom:6px;}
.p-panel-sub{font-family:var(--fm);font-size:10px;letter-spacing:3px;color:var(--cyan);text-transform:uppercase;margin-bottom:14px;}
.p-panel-body{font-size:15px;color:#592209;line-height:1.7;font-style:italic;}
.p-traits{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;}
.p-trait{background:rgba(229,138,69,.1);border:1px solid rgba(229,138,69,.2);border-radius:20px;padding:5px 14px;font-family:var(--fm);font-size:10px;letter-spacing:1px;color:var(--gold);}

/* Aura */
.aura-wrap{text-align:center;padding:40px 20px;margin-bottom:48px;}
.aura-glow{width:160px;height:160px;border-radius:50%;margin:0 auto 20px;display:flex;align-items:center;justify-content:center;font-size:50px;animation:aura-pulse 3s ease-in-out infinite;}
@keyframes aura-pulse{0%,100%{box-shadow:0 0 40px var(--ac,rgba(229,138,69,.5)),0 0 80px var(--ac,rgba(229,138,69,.25));}50%{box-shadow:0 0 80px var(--ac,rgba(229,138,69,.8)),0 0 160px var(--ac,rgba(229,138,69,.4));}}
.aura-name{font-family:var(--fd);font-size:22px;color:var(--gold);margin-bottom:8px;}
.aura-meaning{font-size:16px;color:#592209;font-style:italic;}

/* Lucky system */
.lucky-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px;margin-bottom:48px;}
.lucky-item{background:var(--glass);border:1px solid var(--gb);border-radius:14px;padding:18px 12px;text-align:center;transition:transform .2s;}
.lucky-item:hover{transform:translateY(-3px);}
.lucky-icon{font-size:26px;margin-bottom:8px;}
.lucky-type{font-family:var(--fm);font-size:9px;letter-spacing:3px;color:#592209;text-transform:uppercase;margin-bottom:5px;}
.lucky-val{font-family:var(--fd);font-size:15px;color:var(--gold);}

/* Gauge */
.gauge-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:16px;margin-bottom:48px;}
.gauge-item{background:var(--glass);border:1px solid var(--gb);border-radius:16px;padding:20px;text-align:center;backdrop-filter:blur(8px);}
.gauge-svg{width:100px;height:100px;display:block;margin:0 auto 10px;transform:rotate(-90deg);}
.gauge-track{fill:none;stroke:rgba(89,34,9,0.05);stroke-width:8;}
.gauge-fill{fill:none;stroke-width:8;stroke-linecap:round;transition:stroke-dashoffset 2s cubic-bezier(.4,0,.2,1);}
.gauge-inner{display:grid;place-items:center;}
.gauge-svg-wrap{display:grid;place-items:center;width:100px;height:100px;margin:0 auto 10px;}
.gauge-svg2{width:100px;height:100px;transform:rotate(-90deg);grid-area:1/1;}
.gauge-num{grid-area:1/1;font-family:var(--fd);font-size:20px;color:var(--gold);font-weight:700;}
.gauge-label{font-family:var(--fm);font-size:10px;letter-spacing:2px;color:#592209;text-transform:uppercase;}

/* Power years */
.pyears-wrap{margin-bottom:48px;}
.py-item{display:flex;align-items:center;gap:16px;padding:12px 0;border-bottom:1px solid rgba(89,34,9,0.2);}
.py-year{font-family:var(--fd);font-size:18px;color:var(--gold);width:60px;flex-shrink:0;}
.py-stars{flex:1;}
.py-desc{font-size:14px;color:#592209;font-style:italic;width:220px;text-align:right;}

/* Forecast */
.forecast-tabs{display:flex;gap:10px;margin-bottom:20px;flex-wrap:wrap;}
.f-tab{padding:8px 18px;border-radius:20px;font-family:var(--fm);font-size:10px;letter-spacing:2px;text-transform:uppercase;cursor:pointer;border:1px solid rgba(89,34,9,0.1);background:transparent;color:#592209;transition:all .3s;}
.f-tab.active{background:linear-gradient(135deg,var(--pur),var(--pink));border-color:transparent;color:#F5E9D6;box-shadow:0 0 20px rgba(89,34,9,.3);}
.forecast-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-bottom:48px;}
@media(max-width:600px){.forecast-grid{grid-template-columns:repeat(2,1fr);}}
.fc-item{background:var(--glass);border:1px solid var(--gb);border-radius:12px;padding:14px 10px;text-align:center;}
.fc-icon{font-size:22px;margin-bottom:6px;}
.fc-type{font-family:var(--fm);font-size:9px;letter-spacing:2px;color:#592209;text-transform:uppercase;margin-bottom:6px;}
.fc-bar{height:5px;background:rgba(89,34,9,0.2);border-radius:3px;overflow:hidden;margin-bottom:7px;}
.fc-bfill{height:100%;border-radius:3px;transition:width 1.6s cubic-bezier(.4,0,.2,1);width:0;}
.fc-bfill.go{width:var(--fw,0%);}
.fc-val{font-family:var(--fd);font-size:15px;font-weight:700;color:var(--fcolor,var(--gold));}

/* AI Chat */
.chat-wrap{background:var(--glass);border:1px solid var(--gb);border-radius:20px;padding:24px;margin-bottom:48px;backdrop-filter:blur(12px);}
.chat-msgs{max-height:320px;overflow-y:auto;margin-bottom:16px;display:flex;flex-direction:column;gap:12px;}
.chat-msgs::-webkit-scrollbar{width:4px;}
.chat-msgs::-webkit-scrollbar-thumb{background:rgba(89,34,9,.4);border-radius:2px;}
.chat-msg{padding:12px 16px;border-radius:12px;font-size:15px;line-height:1.6;max-width:85%;}
.chat-msg.user{background:linear-gradient(135deg,rgba(89,34,9,.25),rgba(89,34,9,.15));border:1px solid rgba(89,34,9,.2);align-self:flex-end;font-style:italic;}
.chat-msg.ai{background:rgba(229,138,69,.07);border:1px solid rgba(229,138,69,.15);align-self:flex-start;color:#592209;}
.chat-msg.loading{color:#592209;font-style:italic;font-size:14px;}
.chat-row{display:flex;gap:10px;}
.chat-input{flex:1;background:rgba(89,34,9,0.05);border:1px solid rgba(89,34,9,0.05);border-radius:10px;padding:12px 16px;color:#301607;font-family:var(--fb);font-size:15px;outline:none;transition:border .3s;}
.chat-input:focus{border-color:var(--gold);}
.chat-send{padding:12px 20px;background:linear-gradient(135deg,var(--gold),var(--gold2));border:none;border-radius:10px;color:#F5E9D6;font-family:var(--fd);font-size:11px;letter-spacing:1px;cursor:pointer;transition:transform .2s;white-space:nowrap;}
.chat-send:hover{transform:translateY(-1px);}
.chat-send:disabled{opacity:.5;cursor:not-allowed;}
.chat-qs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;}
.chat-q{padding:6px 14px;background:rgba(89,34,9,.1);border:1px solid rgba(89,34,9,.2);border-radius:20px;font-size:13px;color:#592209;cursor:pointer;transition:all .2s;font-style:italic;}
.chat-q:hover{background:rgba(89,34,9,.2);color:#301607;}

/* Universe scoreboard */
.scoreboard{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:14px;margin-bottom:48px;}
.sb-item{background:var(--glass);border:1px solid var(--gb);border-radius:16px;padding:20px;text-align:center;backdrop-filter:blur(8px);}
.sb-icon{font-size:24px;margin-bottom:10px;}
.sb-label{font-family:var(--fm);font-size:9px;letter-spacing:2px;color:#592209;text-transform:uppercase;margin-bottom:8px;}
.sb-score{font-family:var(--fd);font-size:26px;color:var(--gold);}

/* WOW finale */
.wow-wrap{text-align:center;padding:60px 20px;background:radial-gradient(ellipse at center,rgba(229,138,69,.06),transparent 70%);border-radius:24px;border:1px solid rgba(229,138,69,.1);margin-bottom:48px;}
.wow-title{font-family:var(--fd);font-size:clamp(18px,3vw,32px);color:var(--gold);margin-bottom:8px;text-shadow:0 0 40px rgba(229,138,69,.4);}
.wow-sub{font-family:var(--fm);font-size:10px;letter-spacing:5px;color:#592209;text-transform:uppercase;margin-bottom:40px;}
.wow-cols{display:grid;grid-template-columns:1fr 1fr;gap:24px;text-align:left;}
@media(max-width:600px){.wow-cols{grid-template-columns:1fr;}}
.wow-col-title{font-family:var(--fm);font-size:10px;letter-spacing:3px;text-transform:uppercase;margin-bottom:14px;}
.wow-item{display:flex;align-items:flex-start;gap:10px;margin-bottom:10px;font-size:14px;color:#592209;font-style:italic;}

/* Reset */
.reset-btn{display:block;margin:0 auto;padding:14px 40px;background:transparent;border:1px solid rgba(89,34,9,0.1);border-radius:50px;color:#592209;font-family:var(--fm);font-size:11px;letter-spacing:3px;text-transform:uppercase;cursor:pointer;transition:all .3s;}
.reset-btn:hover{border-color:var(--gold);color:var(--gold);box-shadow:0 0 30px rgba(229,138,69,.15);}

/* Couple header */
.r-header{text-align:center;padding:50px 20px 40px;}
.r-name{font-family:var(--fd);font-size:clamp(18px,3vw,32px);background:linear-gradient(135deg,var(--gold),var(--gold2));-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;margin-bottom:6px;}
.r-sub{font-family:var(--fm);font-size:10px;letter-spacing:4px;color:rgba(48,22,7,0.75);text-transform:uppercase;}

/* Shareable card */
.share-card{background:#F5E9D6;border:1px solid rgba(229,138,69,.25);border-radius:20px;padding:32px;text-align:center;margin-bottom:48px;position:relative;overflow:hidden;}
.share-card::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse at 50% 0%,rgba(229,138,69,.08),transparent 60%);pointer-events:none;}
.share-title{font-family:var(--fd);font-size:11px;letter-spacing:4px;color:var(--gold);text-transform:uppercase;margin-bottom:20px;}
.share-inner{display:inline-block;background:linear-gradient(135deg,rgba(229,138,69,.06),rgba(89,34,9,.06));border:1px solid rgba(229,138,69,.15);border-radius:16px;padding:24px 32px;margin-bottom:20px;}
.share-sname{font-family:var(--fd);font-size:20px;color:#301607;margin-bottom:4px;}
.share-zodiac{font-family:var(--fm);font-size:11px;letter-spacing:3px;color:var(--gold);text-transform:uppercase;margin-bottom:14px;}
.share-tags{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;}
.share-tag{background:rgba(229,138,69,.12);border:1px solid rgba(229,138,69,.2);border-radius:20px;padding:4px 14px;font-family:var(--fm);font-size:10px;color:var(--gold);}
.share-btns{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;}
.share-btn{padding:10px 20px;border-radius:20px;font-family:var(--fm);font-size:10px;letter-spacing:2px;text-transform:uppercase;cursor:pointer;transition:transform .2s;border:none;color:#301607;}
.share-btn:hover{transform:translateY(-2px);}

/* Results page: gentle entrance + hover + a very subtle energy-badge glow pulse */
@keyframes rfade-up{from{opacity:0;transform:translateY(16px);}to{opacity:1;transform:translateY(0);}}
.r-sec{animation:rfade-up .6s ease-out both;}
.r-hcard{transition:transform .2s ease,border-color .2s ease;}
.r-hcard:hover{transform:translateY(-4px);border-color:rgba(89,34,9,0.45)!important;}
@keyframes energy-glow-pulse{0%,100%{opacity:0.98;}50%{opacity:1;filter:brightness(1.02);}}
.energy-badge{animation:energy-glow-pulse 3.5s ease-in-out infinite;}
/* Janma Kundali form: responsive type scale (Cinzel heading, DM Sans body), scoped to .bc-form */
.bc-form .bc-eyebrow{font-size:15px;}
@media (max-width:480px){.bc-form .bc-orn{display:none;}}
.bc-form .bc-h1{font-family:Cinzel,Georgia,serif;font-weight:600;font-size:clamp(24px,2.4vw,30px);line-height:1.2;letter-spacing:.03em;text-transform:uppercase;}
.bc-form .bc-sub{font-size:15px;line-height:1.5;}
.bc-form .bc-intro{font-size:14px;line-height:1.5;}
.bc-form .bc-input{font-size:16px;padding:10px 14px;min-height:46px;}
.bc-form .ratna-input{font-size:16px;min-height:46px;}
.bc-form .ratna-option{font-size:15.5px;}
.bc-form .bc-submit{font-size:15px;padding:13px;}
@media (min-width:1024px){
  .bc-form .bc-input{font-size:15px;padding:8px 12px;min-height:42px;}
  .bc-form .ratna-input{font-size:15px;min-height:42px;}
}
/* Short laptop screens (720-768px tall, or scaled displays): trim vertical space a little */
@media (min-width:640px) and (max-height:780px){
  .bc-form{padding-top:44px!important;padding-bottom:40px!important;}
  .bc-form .bc-h1{font-size:clamp(22px,2.1vw,26px);}
  .bc-form .bc-eyebrow{font-size:14px;}
  .bc-form .bc-input{padding:7px 12px;min-height:40px;}
  .bc-form .ratna-input{min-height:40px;}
  .bc-form .bc-submit{padding:11px;}
}
`;

const styleEl = document.createElement("style");
styleEl.textContent = css;
document.head.appendChild(styleEl);

// ── Data helpers ─────────────────────────────────────────────────────────────
const DAYS   = Array.from({length:31},(_,i)=>i+1);
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const YEARS  = Array.from({length:120},(_,i)=>new Date().getFullYear()-i);
const HOURS  = Array.from({length:12},(_,i)=>String(i+1).padStart(2,"0"));
const MINS   = ["00","05","10","15","20","25","30","35","40","45","50","55"];

function getZodiac(d,m){
  const s=[["Capricorn",1,19],["Aquarius",2,18],["Pisces",3,20],["Aries",4,19],["Taurus",5,20],["Gemini",6,20],["Cancer",7,22],["Leo",8,22],["Virgo",9,22],["Libra",10,22],["Scorpio",11,21],["Sagittarius",12,21],["Capricorn",12,31]];
  for(const[z,mo,dy]of s)if(m<mo||(m===mo&&d<=dy))return z;
  return "Capricorn";
}
function getLP(dob){
  let s=dob.replace(/-/g,"").split("").map(Number).reduce((a,b)=>a+b,0);
  while(s>9&&s!==11&&s!==22)s=String(s).split("").map(Number).reduce((a,b)=>a+b,0);
  return s;
}
const ZODIAC_SYMBOLS={Aries:"♈",Taurus:"♉",Gemini:"♊",Cancer:"♋",Leo:"♌",Virgo:"♍",Libra:"♎",Scorpio:"♏",Sagittarius:"♐",Capricorn:"♑",Aquarius:"♒",Pisces:"♓"};
const ZODIAC_IMAGES={Aries:zodiacAries,Taurus:zodiacTaurus,Gemini:zodiacGemini,Cancer:zodiacCancer,Leo:zodiacLeo,Virgo:zodiacVirgo,Libra:zodiacLibra,Scorpio:zodiacScorpio,Sagittarius:zodiacSagittarius,Capricorn:zodiacCapricorn,Aquarius:zodiacAquarius,Pisces:zodiacPisces};

const ZODIAC_HERO_TRAITS={
  Aries:"boldness, energy, and pioneering spirit",Taurus:"steadiness, sensuality, and quiet determination",
  Gemini:"curiosity, wit, and effortless charm",Cancer:"warmth, intuition, and emotional depth",
  Leo:"warmth, presence, and creative power",Virgo:"precision, humility, and quiet mastery",
  Libra:"charm, balance, and a refined sense of beauty",Scorpio:"intensity, magnetism, and fearless depth",
  Sagittarius:"optimism, adventure, and expansive vision",Capricorn:"discipline, ambition, and enduring strength",
  Aquarius:"originality, vision, and independent thinking",Pisces:"imagination, compassion, and dreamy intuition",
};

const LIFE_PATH_TRAITS={
  1:"leadership, independence, and pioneering drive",2:"diplomacy, partnership, and gentle strength",
  3:"creativity, expression, and joyful communication",4:"structure, reliability, and the discipline to build lasting things",
  5:"freedom, adaptability, and a hunger for new experience",6:"nurturing, responsibility, and a devotion to home and community",
  7:"introspection, wisdom, and a search for deeper truth",8:"ambition, influence, and the ability to build something meaningful",
  9:"compassion, idealism, and a global, humanitarian outlook",11:"intuition, inspiration, and a heightened spiritual sensitivity",
  22:"vision paired with the discipline to make it real at scale",33:"selfless compassion and a rare gift for healing others",
};

// Nominatim place search
async function searchPlaces(q){
  if(!q||q.length<2)return[];
  let d;
  try{
    const r=await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=4&addressdetails=1`,{headers:{"Accept-Language":"en"}});
    if(!r.ok)return[];
    d=await r.json();
  }catch{return[];}
  return d.map(x=>({display:x.display_name.split(",").slice(0,3).join(", "),city:x.address?.city||x.address?.town||x.address?.village||x.name,state:x.address?.state||"",country:x.address?.country||"",lat:parseFloat(x.lat),lon:parseFloat(x.lon)}));
}

// ── Starfield ─────────────────────────────────────────────────────────────────
function Starfield(){
  const stars=Array.from({length:140},(_,i)=>({id:i,x:Math.random()*100,y:Math.random()*100,sz:Math.random()*2+.4,d:(Math.random()*4+2).toFixed(1),dl:(Math.random()*6).toFixed(2),op:(Math.random()*.6+.2).toFixed(2)}));
  return <div className="sf">{stars.map(s=><div key={s.id} className="st" style={{left:`${s.x}%`,top:`${s.y}%`,width:s.sz,height:s.sz,"--d":`${s.d}s`,"--dl":`${s.dl}s`,"--op":s.op} as CSSProperties}/>)}</div>;
}

// ── Place input ───────────────────────────────────────────────────────────────
function PlaceInput({value,onChange}){
  const {t:tr}=useTranslation();
  const [q,setQ]=useState(value?.display||"");
  const [res,setRes]=useState([]);
  const [open,setOpen]=useState(false);
  const t=useRef(null);
  const handleChange=e=>{
    const v=e.target.value; setQ(v);
    clearTimeout(t.current);
    if(v.length<2){setRes([]);return;}
    t.current=setTimeout(async()=>{const r=await searchPlaces(v);setRes(r);setOpen(r.length>0);},400);
  };
  const pick=r=>{setQ(r.display);onChange(r);setOpen(false);};
  return(
    <div className="pl-wrap">
      <input id="bc-place" autoComplete="off" className="f-input" value={q} onChange={handleChange} onBlur={()=>setTimeout(()=>setOpen(false),200)} placeholder={tr("birthChart.form.cityPlaceholder")}/>
      {open&&<div className="pl-drop">{res.map((r,i)=><div key={i} className="pl-item" onMouseDown={()=>pick(r)}>{r.display}<small>{r.lat?.toFixed(4)}, {r.lon?.toFixed(4)}</small></div>)}</div>}
    </div>
  );
}

// ── Loading ───────────────────────────────────────────────────────────────────
function Loading({name}){
  const {t}=useTranslation();
  const LSTEPS=[t("birthChart.loading.step1"),t("birthChart.loading.step2"),t("birthChart.loading.step3")];
  return <FullScreenLoader title={name?t("birthChart.loading.titleNamed",{name}):t("birthChart.loading.title")} description={t("birthChart.loading.description")} steps={LSTEPS} testId="birthchart-loader" />;
}

// ── Detailed Insights tab data (per-zodiac descriptions + generic advice/pattern) ──
const INSIGHT_TABS=[
  {key:"love",         label:"Love",         image:loveInsightImg,         color:"#9B2C1D"},
  {key:"career",       label:"Career",       image:careerInsightImg,       color:"#592209"},
  {key:"money",        label:"Money",        image:moneyInsightImg,        color:"#301607"},
  {key:"health",       label:"Health",       image:healthInsightImg,       color:"#592209"},
  {key:"spirituality", label:"Spirituality", image:spiritualityInsightImg, color:"#592209"},
];

const INSIGHT_EXTRA={
  love:{advice:"Choose partners who respect your depth and support your dreams.",pattern:"You seek depth, honesty, and real emotional connection.",focus:"Open your heart without fear.",growth:"Balance protecting yourself with staying vulnerable."},
  career:{advice:"Focus your energy on one path — mastery beats scattered effort.",pattern:"You thrive when your work aligns with your values.",focus:"Commit fully to one path before chasing the next.",growth:"Let others carry some of the weight too."},
  money:{advice:"Patient, values-aligned decisions build your most lasting wealth.",pattern:"You build wealth through patience and smart timing.",focus:"Track where your money actually goes.",growth:"Take calculated risks instead of only playing safe."},
  health:{advice:"Balance mind, body, and emotion — small daily rituals compound.",pattern:"Your body reflects your emotional state closely.",focus:"Prioritize rest as much as ambition.",growth:"Build small sustainable habits, not extreme resets."},
  spirituality:{advice:"Trust the quiet voice within; it already knows the way forward.",pattern:"You're drawn to meaning beyond the material.",focus:"Make space for stillness and reflection.",growth:"Trust intuition even without full proof."},
};

function getInsightText(category, zodiac, name, lifePath){
  const n=name||"You", lp=lifePath||7, z=zodiac||"Leo";
  const maps={
    career:{
      Aries:`${n}, your Aries fire drives you toward leadership roles. Entrepreneurship, athletics management, emergency services, or any path requiring bold decision-making suits you perfectly. Life Path ${lp} amplifies your ability to start ventures others fear to begin.`,
      Taurus:`${n}, your Taurus nature thrives in finance, real estate, architecture, music, or luxury brands. You build wealth slowly and surely — your Life Path ${lp} energy rewards patience with extraordinary long-term returns.`,
      Gemini:`${n}, your Gemini mind excels in communication-heavy careers — journalism, marketing, teaching, software development, or content creation. Life Path ${lp} gives you the adaptability to master multiple disciplines simultaneously.`,
      Cancer:`${n}, your Cancer sensitivity makes you extraordinary in psychology, healthcare, hospitality, real estate, or any role involving deep human care. Life Path ${lp} positions you to build things that nurture others.`,
      Leo:`${n}, your Leo energy was born for the spotlight — entertainment, leadership, brand building, politics, or any stage where your confidence inspires others. Life Path ${lp} amplifies your natural magnetism.`,
      Virgo:`${n}, your Virgo precision excels in data science, medicine, research, editing, nutrition, or any field demanding mastery of detail. Life Path ${lp} gives your analytical mind an extraordinary edge.`,
      Libra:`${n}, your Libra energy thrives in law, diplomacy, design, fashion, psychology, or any field requiring refined judgment. Life Path ${lp} draws you toward roles where you create balance and beauty.`,
      Scorpio:`${n}, your Scorpio intensity suits investigation, psychology, surgery, finance, research, or any path requiring penetrating insight. Life Path ${lp} gives you the focus to uncover what others cannot see.`,
      Sagittarius:`${n}, your Sagittarius spirit thrives in travel, philosophy, publishing, higher education, international business, or entrepreneurship. Life Path ${lp} keeps expanding your world in ways that feel like destiny.`,
      Capricorn:`${n}, your Capricorn ambition is built for executive roles, engineering, finance, government, or long-term enterprise building. Life Path ${lp} rewards your discipline with authority and legacy.`,
      Aquarius:`${n}, your Aquarius vision belongs in technology, social innovation, science, humanitarian work, or startup culture. Life Path ${lp} positions you as someone who changes systems, not just works within them.`,
      Pisces:`${n}, your Pisces imagination flourishes in art, music, healing, spirituality, film, or any path where intuition leads. Life Path ${lp} connects your inner world to a higher creative purpose.`,
    },
    love:{
      Aries:`${n}, your Aries heart loves passionately and fully — but you need a partner who matches your intensity without being overwhelmed by it. Love often arrives unexpectedly through competitive or adventurous encounters.`,
      Taurus:`${n}, your Taurus soul craves deep, loyal, sensual connection. You take time to trust, but once you do, you love for life. A grounded, affectionate partner who values stability will complete your world.`,
      Gemini:`${n}, your Gemini spirit needs a partner who stimulates your mind as much as your heart. Intellectual chemistry is your love language. You may find deep love through conversation and shared ideas.`,
      Cancer:`${n}, your Cancer heart gives everything — sometimes too much. You are learning to receive love as generously as you give it. Your ideal partner provides the safe harbor your soul has always needed.`,
      Leo:`${n}, your Leo heart demands to be seen, celebrated, and adored — and you give that back tenfold. You attract admirers easily, but deep love comes when someone matches your loyalty, not just your light.`,
      Virgo:`${n}, your Virgo love is devoted, thoughtful, and quietly profound. You show love through acts of service and careful attention — your partner needs to recognize these subtle expressions.`,
      Libra:`${n}, your Libra soul was literally made for partnership. You are at your best when deeply loved, and give extraordinary beauty back. A connection of rare elegance is either present or approaching.`,
      Scorpio:`${n}, your Scorpio love is all-or-nothing — no shallow connections satisfy you. You sense your partner's soul before you know their name. When you find your equal, the bond is unbreakable.`,
      Sagittarius:`${n}, your Sagittarius heart loves freely and needs a partner who is a companion, not a cage. Love that expands your world — through travel, philosophy, shared adventures — is what sustains you.`,
      Capricorn:`${n}, your Capricorn heart is deeply loyal but cautious with vulnerability. You love through commitment and acts of security. Your ideal partner respects your ambition and celebrates your drive.`,
      Aquarius:`${n}, your Aquarius heart needs intellectual and spiritual connection above all. You love unconventionally, deeply, and often unexpectedly. Your ideal partner is your best friend first.`,
      Pisces:`${n}, your Pisces heart loves with a depth that borders on spiritual. You feel your partner's emotions as your own. Protecting your sensitive energy while staying open is your love journey.`,
    },
    money:{
      Aries:`${n}, your wealth comes through bold initiative and first-mover advantage. You are wired to spot opportunities before the crowd — channel your energy into one focused direction and let compounding do the rest.`,
      Taurus:`${n}, your wealth is built through consistency, property, and long-term investments. Start early, invest in tangibles, and trust that your steady pace will out-earn those who sprint and crash.`,
      Gemini:`${n}, your wealth potential is highest in communication, media, or multi-income streams. Your adaptability is your financial superpower — but avoid spreading too thin across too many ideas.`,
      Cancer:`${n}, your wealth often comes through real estate, family business, or caring-based enterprises. You build financial security instinctively, but must overcome the fear of charging what you're worth.`,
      Leo:`${n}, your wealth comes through personal brand, performance, and leadership. People pay premium prices for your charisma and confidence — build platforms, not just jobs.`,
      Virgo:`${n}, your wealth is built through mastery, systems, and impeccable execution. Investing in your own skills and building efficient income systems generates significant long-term wealth.`,
      Libra:`${n}, your wealth flows through partnerships, aesthetics, and high-end markets. Business partnerships and creative ventures aligned with beauty and harmony are your most natural wealth channels.`,
      Scorpio:`${n}, your wealth comes through deep research, strategic investment, and transformational work. Financial power grows when you combine investigative instinct with long-term compounding.`,
      Sagittarius:`${n}, your wealth comes through expansion — international ventures, publishing, teaching, or entrepreneurship at scale. Building systems around your freedom-loving nature is key to lasting abundance.`,
      Capricorn:`${n}, your wealth is almost inevitable given enough time. Real estate, equities, and strategic career advancement build a legacy that outlasts you — start now, time is your greatest asset.`,
      Aquarius:`${n}, your wealth comes through innovation and disruption. You see solutions others don't, and the market rewards that vision — technology and intellectual property are your highest-return channels.`,
      Pisces:`${n}, your wealth comes through creative work, intuitive investments, and often unexpected sources. Your imagination is literally monetizable — many Pisces build wealth through art or healing work.`,
    },
    health:{
      Aries:`${n}, your competitive fire needs regular physical outlets — intense workouts, sports, or martial arts keep your energy balanced. Watch for impulsive injuries when you push too hard, too fast.`,
      Taurus:`${n}, your body craves comfort, good food, and steady rhythms. Build gentle, consistent movement into your life, and watch your tendency to indulge past the point of balance.`,
      Gemini:`${n}, your nervous system runs fast and restless. Breathing exercises, regular sleep, and reducing mental overstimulation protect you from anxiety and burnout more than any diet.`,
      Cancer:`${n}, your emotional world and physical health are deeply linked — stress shows up in your stomach and sleep first. Gentle self-care rituals and time near water restore you quickly.`,
      Leo:`${n}, your heart, quite literally, is your power center. Cardiovascular health and joyful movement keep your natural vitality burning bright without burning out.`,
      Virgo:`${n}, you are naturally attuned to your body's signals, sometimes to the point of worry. Trust routines over obsession — rest is as productive as any task on your list.`,
      Libra:`${n}, balance is your body's love language — in diet, sleep, and relationships alike. Gentle detox habits and calm environments serve you especially well.`,
      Scorpio:`${n}, your intensity runs deep, including physically. Regular release — through intense exercise, therapy, or creative expression — keeps buried tension from settling in.`,
      Sagittarius:`${n}, you feel best in motion — travel, sport, and open spaces keep your spirit and body aligned. Watch for restlessness turning into overexertion or skipped recovery.`,
      Capricorn:`${n}, discipline serves you well physically, but don't let ambition override rest. Pace yourself for the marathon, not the sprint, as you build your long-term legacy.`,
      Aquarius:`${n}, your energy runs on innovation and stimulation — circulation and nervous system health benefit from grounding practices that pull you out of your head.`,
      Pisces:`${n}, your sensitive system absorbs the energy around you, for better or worse. Time alone, water-based rest, and protecting your sleep are essential for you.`,
    },
    spirituality:{
      Aries:`${n}, you were born to ignite. Your purpose is to courageously begin what others are afraid to start. Life Path ${lp} confirms your soul mission is one of pioneering and activation.`,
      Taurus:`${n}, you were born to build. Your purpose is to create lasting beauty, stability, and abundance — not just for yourself, but as a model for others. Life Path ${lp} anchors this mission.`,
      Gemini:`${n}, you were born to connect and communicate. Your purpose is to bridge worlds and translate complex truths into understanding. Life Path ${lp} amplifies your role as a messenger.`,
      Cancer:`${n}, you were born to nurture and protect. Your purpose is to create emotional safety for others. Life Path ${lp} confirms your deepest power is making others feel truly seen.`,
      Leo:`${n}, you were born to inspire. Your purpose is to shine so brightly that others find permission to do the same. Life Path ${lp} places you in a mission of leadership and generosity.`,
      Virgo:`${n}, you were born to perfect and heal. Your purpose is to bring order, health, and precision to a chaotic world. Life Path ${lp} confirms a soul mission of devoted service.`,
      Libra:`${n}, you were born to harmonize. Your purpose is to bring beauty, fairness, and balance into every relationship you touch. Life Path ${lp} confirms you as a cosmic bridge-builder.`,
      Scorpio:`${n}, you were born to transform. Your purpose is to descend into the depths and emerge with truths that change lives. Life Path ${lp} marks you as a catalyst for evolution.`,
      Sagittarius:`${n}, you were born to expand. Your purpose is to seek truth at the edge of the known world. Life Path ${lp} confirms a soul mission of teaching and spiritual liberation.`,
      Capricorn:`${n}, you were born to master and lead. Your purpose is to build structures that endure beyond your lifetime. Life Path ${lp} confirms a mission of disciplined greatness.`,
      Aquarius:`${n}, you were born to revolutionize. Your purpose is to see the future others cannot imagine. Life Path ${lp} marks you as a visionary whose work serves all of humanity.`,
      Pisces:`${n}, you were born to transcend. Your purpose is to dissolve boundaries between the seen and unseen through art, compassion, and spiritual depth. Life Path ${lp} confirms this calling.`,
    },
  };
  const cat=maps[category]?category:"career";
  const m=maps[cat];
  const key=m[z]?z:"Leo";
  return i18n.t(`birthChart.insightText.${cat}.${key}`,{n,lp,defaultValue:m[key]});
}

// ── Results ───────────────────────────────────────────────────────────────────
// Everything shown here depends on the user's inputs: the Sun sign (date lookup) and the Life Path
// number (digit sum). The interpretive text is fixed per sign / number — nothing is generated at random
// and no planetary positions, houses or ascendant are calculated.
function lifePathWorking(dob:string){
  const digits=dob.replace(/-/g,"").split("").map(Number);
  const steps=[`${digits.join(" + ")} = ${digits.reduce((a,b)=>a+b,0)}`];
  let s=digits.reduce((a,b)=>a+b,0);
  while(s>9&&s!==11&&s!==22){
    const d=String(s).split("").map(Number);
    s=d.reduce((a,b)=>a+b,0);
    steps.push(`${d.join(" + ")} = ${s}`);
  }
  return steps;
}

const RASHI_BY_SIGN:Record<string,string>={Aries:"Mesha",Taurus:"Vrishabha",Gemini:"Mithuna",Cancer:"Karka",Leo:"Simha",Virgo:"Kanya",Libra:"Tula",Scorpio:"Vrischika",Sagittarius:"Dhanu",Capricorn:"Makara",Aquarius:"Kumbha",Pisces:"Meena"};
function formatCoord(v:number,pos:string,neg:string){const d=v>=0?pos:neg;return `${Math.abs(v).toFixed(2)}° ${i18n.t(`birthChart.compass.${d.toLowerCase()}`,{defaultValue:d})}`;}

const resultsCss=`
.bcp-hero{display:grid;grid-template-columns:1.3fr 1fr;gap:48px;align-items:center;margin-bottom:56px;padding-top:20px;}
.bcp-hero-art{display:flex;align-items:center;justify-content:center;position:relative;}
.bcp-hero-art img{width:100%;max-width:380px;height:auto;object-fit:contain;filter:drop-shadow(0 0 40px rgba(255,126,71,0.4));}
.bcp-facts{display:flex;gap:24px;flex-wrap:wrap;}
.bcp-two{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:56px;}
.bcp-tabs{display:flex;gap:8px;border-bottom:1px solid rgba(89,34,9,0.28);margin-bottom:28px;flex-wrap:wrap;}
.bcp-insight{display:grid;grid-template-columns:200px 1.6fr 1fr;gap:32px;align-items:start;}
.bcp-chip{display:inline-block;padding:6px 14px;border:1px solid rgba(255,126,71,0.35);border-radius:20px;font-size:14px;color:#301607;background:rgba(255,126,71,0.06);margin:0 8px 8px 0;}
@media(max-width:900px){.bcp-hero{grid-template-columns:1fr;gap:24px;text-align:center}.bcp-facts{justify-content:center}.bcp-insight{grid-template-columns:1fr}.bcp-insight>div:first-child{margin:0 auto}}
@media(max-width:700px){.bcp-two{grid-template-columns:1fr}}
`;

function Results({data,onReset}){
  const {t}=useTranslation();
  const {g}=useGlossary();
  const zt=useZodiacText();
  const {name,zodiac,lifePath,dob,time,place,kundali}=data;
  const rashiOf=(sign:string,fallback:string)=>t(`birthChart.rashiName.${sign}`,{defaultValue:fallback});
  const rashiName=rashiOf(zodiac,RASHI_BY_SIGN[zodiac]||zodiac);
  const sign=zodiacSigns.find(z=>z.name===zodiac);
  const zodiacImg=ZODIAC_IMAGES[zodiac];
  const [insightTab,setInsightTab]=useState("love");

  const [dy,dm,dd]=dob.split("-");
  const dobFormatted=`${dd} ${t(`birthChart.months.${+dm-1}`,{defaultValue:MONTHS[+dm-1]})} ${dy}`;
  const heroDesc=t("birthChart.hero.desc",{rashi:rashiName,traits:ZODIAC_HERO_TRAITS[zodiac]?t(`birthChart.heroTraits.${zodiac}`,{defaultValue:ZODIAC_HERO_TRAITS[zodiac]}):t("birthChart.heroTraitsFallback"),lifePath,lpTraits:LIFE_PATH_TRAITS[lifePath]?t(`birthChart.lifePathTraits.${lifePath}`,{defaultValue:LIFE_PATH_TRAITS[lifePath]}):t("birthChart.lifePathFallbackHero")});
  const working=lifePathWorking(dob);

  const cardStyle:CSSProperties={background:"#FBF5EC",border:"1px solid rgba(89,34,9,0.2)",borderRadius:16,padding:28};
  const sectionTitle:CSSProperties={fontFamily:"'DM Sans', system-ui, sans-serif",fontSize:"clamp(22px,4vw,28px)",color:"#301607",fontWeight:700,textAlign:"center",textTransform:"uppercase",marginBottom:28,letterSpacing:"0.03em"};
  const smallLabel:CSSProperties={color:"#6B4A37",fontWeight:700,fontSize:13,letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:10};

  const activeTab=INSIGHT_TABS.find(tb=>tb.key===insightTab);
  const insightText=getInsightText(insightTab,zodiac,name,lifePath);
  const insightExtra=INSIGHT_EXTRA[insightTab];

  return(
    <div data-testid="bc-results" style={{maxWidth:1100,margin:"0 auto",padding:"20px 20px 100px",color:"#301607",fontFamily:"'DM Sans',sans-serif"}}>
      <style>{resultsCss}</style>

      {/* ── HERO ── */}
      <div className="r-sec bcp-hero">
        <div>
          <div style={{color:"#6B4A37",fontWeight:700,fontSize:14,letterSpacing:"0.15em",marginBottom:12}}>{t("birthChart.hero.eyebrow",{feature:FEATURES.birthChart.name.toUpperCase()})}</div>
          <h1 style={{fontFamily:"'DM Sans', system-ui, sans-serif",fontSize:"clamp(30px,5vw,52px)",color:"#301607",fontWeight:700,textTransform:"uppercase",letterSpacing:"0.04em",marginBottom:16,lineHeight:1.1,wordBreak:"break-word"}}>{name}</h1>
          <div style={{color:"#592209",fontWeight:700,fontSize:18,marginBottom:20}}>{kundali?.moon.rashi?t("birthChart.hero.chandra",{rashi:rashiOf(kundali.moon.rashi.sign,kundali.moon.rashi.name).toUpperCase()}):kundali?t("birthChart.hero.chandraUnknown"):t("birthChart.hero.surya",{rashi:rashiName.toUpperCase()})} &nbsp;•&nbsp; {t("birthChart.hero.lifePath",{n:lifePath})}</div>
          <p style={{fontSize:18,fontStyle:"italic",lineHeight:1.7,color:"#301607",marginBottom:28}}>{heroDesc}</p>
          <div className="bcp-facts">
            <div style={{display:"flex",alignItems:"center",gap:12}}>
              <div style={{width:44,height:44,borderRadius:"50%",background:"rgba(89,34,9,0.12)",display:"flex",alignItems:"center",justifyContent:"center"}}><Calendar size={20} color="#592209"/></div>
              <div style={{textAlign:"left"}}>
                <div style={{fontWeight:700,fontSize:15}}>{t("birthChart.hero.born",{date:dobFormatted})}</div>
                <div style={{fontSize:13,color:"#6B4A37"}}>{time||t("birthChart.hero.noTime")}</div>
              </div>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:12}}>
              <div style={{width:44,height:44,borderRadius:"50%",background:"rgba(89,34,9,0.12)",display:"flex",alignItems:"center",justifyContent:"center"}}><MapPin size={20} color="#ff7e47"/></div>
              <div style={{textAlign:"left"}}>
                <div style={{fontWeight:700,fontSize:15}}>{place?.name?`${place.name}${place.country?", "+place.country:""}`:t("birthChart.hero.noPlace")}</div>
                <div style={{fontSize:13,color:"#6B4A37"}}>{place?.latitude!=null?`${formatCoord(place.latitude,"N","S")}, ${formatCoord(place.longitude,"E","W")} · ${place.timezone}`:"—"}</div>
              </div>
            </div>
          </div>
        </div>
        <div className="bcp-hero-art">
          <div style={{position:"absolute",inset:"2%",borderRadius:"50%",background:"radial-gradient(circle,rgba(89,34,9,0.18),transparent 70%)",filter:"blur(20px)"}}/>
          <img src={zodiacImg} alt={t("birthChart.hero.symbolAlt",{sign:g("rashi",zodiac)})} style={{position:"relative"}}/>
        </div>
      </div>

      {kundali&&<div className="r-sec" style={{marginBottom:40}}><KundaliSummary k={kundali}/></div>}
      {kundali&&<div className="r-sec" style={{marginBottom:40}}><KundaliGuide k={kundali}/></div>}
      {kundali&&<div className="r-sec" style={{marginBottom:40}}>
        <div style={{...sectionTitle,marginBottom:16}}>{t("birthChart.results.chartDetails")}</div>
        <p className="mb-4 text-sm text-[#6B4A37]">{t(`birthChart.calculation.${kundali.method.ayanamsaMode ?? "icrc"}`)}</p>
        <KundaliPanels k={kundali}/>
      </div>}
      {kundali&&<div className="r-sec" style={{marginBottom:40}}><KundaliAiReading k={kundali}/></div>}

      {/* ── SUN SIGN + LIFE PATH ── */}
      <div className="r-sec bcp-two">
        <div className="r-hcard" style={cardStyle}>
          <div style={smallLabel}>{t("birthChart.card.suryaLabel")}</div>
          <div style={{color:"#301607",fontWeight:800,fontSize:26,marginBottom:4}}>{rashiName} ({g("rashi",zodiac)}) {ZODIAC_SYMBOLS[zodiac]}</div>
          {sign&&<>
            <div style={{color:"rgba(48,22,7,0.85)",fontSize:15,marginBottom:14}}>{zt.element(sign.element)} · {t("birthChart.card.ruler",{ruler:sign.traditionalRuling?t("birthChart.card.rulerPair",{modern:zt.planet(sign.ruling),traditional:zt.planet(sign.traditionalRuling)}):zt.planet(sign.ruling)})}</div>
            <p style={{fontSize:16,lineHeight:1.65,color:"#4A2E1F",marginBottom:16}}>{zt.description(sign)}</p>
            <div style={{marginBottom:12}}>{sign.traits.map((tr,i)=><span key={tr} className="bcp-chip">{zt.trait(sign,i)}</span>)}</div>
            <div style={{fontSize:15,lineHeight:1.6,color:"#4A2E1F"}}><b style={{color:"#301607"}}>{t("birthChart.card.strengths")}</b> {sign.strengths.map((_,i)=>zt.strength(sign,i)).join(", ")}.<br/><b style={{color:"#301607"}}>{t("birthChart.card.watch")}</b> {sign.weaknesses.map((_,i)=>zt.weakness(sign,i)).join(", ")}.</div>
            <Link to={`/zodiac/${zodiac.toLowerCase()}`} style={{display:"inline-block",marginTop:16,color:"#592209",fontWeight:700,fontSize:14}}>{t("birthChart.card.readFull",{sign:g("rashi",zodiac)})}</Link>
          </>}
        </div>
        <div className="r-hcard" style={cardStyle}>
          <div style={smallLabel}>{t("birthChart.card.lifePathLabel")}</div>
          <div style={{color:"#301607",fontWeight:800,fontSize:26,marginBottom:14}}>{t("birthChart.hero.lifePathTitle",{n:lifePath})}</div>
          <p style={{fontSize:16,lineHeight:1.65,color:"#4A2E1F",marginBottom:16}}>{t("birthChart.card.numerology",{n:lifePath,traits:LIFE_PATH_TRAITS[lifePath]?t(`birthChart.lifePathTraits.${lifePath}`,{defaultValue:LIFE_PATH_TRAITS[lifePath]}):t("birthChart.lifePathFallbackCard")})}</p>
          <div style={{...smallLabel,marginBottom:6}}>{t("birthChart.card.working")}</div>
          <div data-testid="lp-working" style={{fontFamily:"'Space Mono',monospace",fontSize:14,lineHeight:1.9,color:"#301607",background:"rgba(89,34,9,0.05)",border:"1px solid rgba(89,34,9,0.28)",borderRadius:10,padding:"12px 14px"}}>
            {working.map((w,i)=><div key={i}>{w}</div>)}
            <div style={{color:"#592209"}}>{t("birthChart.card.lifePathEquals",{n:lifePath})}</div>
          </div>
          <p style={{fontSize:13,lineHeight:1.6,color:"#6B4A37",marginTop:10}}>{t("birthChart.card.digitsNote",{dob})}</p>
        </div>
      </div>

      {/* ── DETAILED INSIGHTS ── */}
      <div className="r-sec" style={{marginBottom:56}}>
        <div style={sectionTitle}>{t("birthChart.insights.title")}</div>
        <div style={{...cardStyle,padding:"28px 24px"}}>
          <div className="bcp-tabs" role="tablist" aria-label={t("birthChart.insights.areas")}>
            {INSIGHT_TABS.map(tb=>(
              <button key={tb.key} role="tab" aria-selected={insightTab===tb.key} onClick={()=>setInsightTab(tb.key)}
                style={{background:"none",border:"none",cursor:"pointer",padding:"12px 18px",fontSize:15,fontWeight:600,
                  color:insightTab===tb.key?"#301607":"#6B4A37",
                  borderBottom:insightTab===tb.key?`2px solid ${tb.color}`:"2px solid transparent"}}>
                {t(`birthChart.insightTabs.${tb.key}`,{defaultValue:tb.label})}
              </button>
            ))}
          </div>

          <div key={insightTab} role="tabpanel" className="r-sec bcp-insight" style={{animationDuration:"0.35s"}}>
            <div style={{width:200,height:200,borderRadius:"50%",overflow:"hidden",border:`1px solid ${activeTab.color}44`,boxShadow:`0 0 30px ${activeTab.color}33`}}>
              <img src={activeTab.image} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>
            </div>

            <div>
              <div style={{fontSize:24,fontWeight:800,color:"#301607",marginBottom:6}}>{t(`birthChart.insightTabs.${activeTab.key}`,{defaultValue:activeTab.label})}</div>
              <div style={{fontSize:13,color:"#6B4A37",marginBottom:14}}>{t("birthChart.insights.themes",{sign:g("rashi",zodiac)})}</div>
              <div style={{fontSize:16,lineHeight:1.7,color:"#4A2E1F",marginBottom:20}}>{insightText}</div>
              <div style={{background:"rgba(89,34,9,0.06)",border:"1px solid rgba(89,34,9,0.25)",borderRadius:12,padding:"16px 18px"}}>
                <div style={{color:"#592209",fontWeight:700,fontSize:14,marginBottom:6,display:"flex",alignItems:"center",gap:8}}><Star size={16}/> {t("birthChart.insights.prompt")}</div>
                <div style={{fontSize:15,color:"#301607"}}>{t(`birthChart.insightExtra.${insightTab}.advice`,{defaultValue:insightExtra.advice})}</div>
              </div>
            </div>

            <div style={{display:"flex",flexDirection:"column",gap:18}}>
              {[{id:"pattern",label:t("birthChart.insights.pattern"),text:t(`birthChart.insightExtra.${insightTab}.pattern`,{defaultValue:insightExtra.pattern}),Icon:Heart},{id:"focus",label:t("birthChart.insights.focus"),text:t(`birthChart.insightExtra.${insightTab}.focus`,{defaultValue:insightExtra.focus}),Icon:Target},{id:"growth",label:t("birthChart.insights.growth"),text:t(`birthChart.insightExtra.${insightTab}.growth`,{defaultValue:insightExtra.growth}),Icon:Compass}].map(({id,label,text,Icon})=>(
                <div key={id} style={{display:"flex",gap:12}}>
                  <div style={{width:36,height:36,borderRadius:"50%",background:"rgba(89,34,9,0.1)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon size={16} color="#ff7e47"/></div>
                  <div>
                    <div style={{color:"#301607",fontWeight:700,fontSize:15,marginBottom:3}}>{label}</div>
                    <div style={{color:"#4A2E1F",fontSize:14,lineHeight:1.5}}>{text}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {kundali&&<div className="r-sec" style={{marginBottom:40}}><KundaliGrowthGuide k={kundali} sunSign={zodiac} lifePath={lifePath} name={name}/></div>}

      <p style={{maxWidth:640,margin:"0 auto 28px",textAlign:"center",fontSize:14,lineHeight:1.7,fontStyle:"italic",color:"#6B4A37"}}>
        {t("birthChart.results.disclaimer")}
      </p>
      {kundali&&<AskDivyaSection feature="birthChart" context={kundaliContext(kundali)+`\nLife Path number: ${lifePath}.`}/>}
      <button onClick={onReset} style={{display:"block",margin:"28px auto 0",padding:"14px 40px",background:"transparent",border:"1px solid rgba(89,34,9,0.28)",borderRadius:50,color:"#4A2E1F",fontSize:13,letterSpacing:"0.1em",textTransform:"uppercase",cursor:"pointer"}}>
        {t("birthChart.results.newProfile")}
      </button>
    </div>
  );
}

// ── Form ──────────────────────────────────────────────────────────────────────
const emptyForm=()=>({firstName:"",lastName:"",day:"",month:"",year:"",hour:"",min:"",ampm:"AM",place:null,ayanamsa:"icrc" as AyanamsaMode});

const bcInputStyle={
  width:"100%", background:"#FBF5EC", border:"1px solid rgba(89,34,9,0.2)",
  borderBottom:"2px solid rgba(89,34,9,0.5)", borderRadius:10,
  color:"#301607", fontFamily:"'DM Sans', system-ui, sans-serif", outline:"none",
};

function BcDivider(){
  return (
    <div style={{display:"flex", alignItems:"center", gap:12, margin:"9px 0"}}>
      <div style={{flex:1, height:1, background:"rgba(89,34,9,0.3)"}}></div>
      <span style={{color:"#592209", fontSize:14}}>✦</span>
      <div style={{flex:1, height:1, background:"rgba(89,34,9,0.3)"}}></div>
    </div>
  );
}

export default function App(){
  const {t}=useTranslation();
  useFeatureTitle(FEATURES.birthChart);
  const [form,setForm]=useState(emptyForm());
  const [phase,setPhase]=useState("form");
  const [chartData,setChartData]=useState(null);
  const [error,setError]=useState("");
  const [placeError,setPlaceError]=useState(undefined);
  const runRef=useRef(0);

  // Scroll offset carries over across phase changes (nothing resets it), so
  // without this the loading/results views can open scrolled down wherever
  // the user had scrolled the (long) form to instead of at the top.
  useEffect(() => { window.scrollTo(0, 0); }, [phase]);

  // Back button returns to form from loading/results phases
  useBackOverride(
    phase !== "form" ? () => { runRef.current++; setPhase("form"); setChartData(null); setError(""); } : null,
    [phase],
  );
  const up=(k,v)=>setForm(f=>({...f,[k]:v}));

  // Saved details fill the EMPTY parts of the form (a draft or typed value is never replaced).
  // The saved 24-hour time is shown as 12-hour hour/minute/AM-PM, exactly, with no rounding.
  const {saveNew}=usePrefill(["name","dateOfBirth","birthTime","birthPlace"],(p)=>{
    setForm(f=>{
      const n={...f};
      if(!f.firstName&&p.firstName){n.firstName=p.firstName;if(!f.lastName&&p.lastName)n.lastName=p.lastName;}
      if(!f.day&&!f.month&&!f.year&&p.dateOfBirth){const[y,m,d]=p.dateOfBirth.split("-").map(Number);n.year=String(y);n.month=String(m);n.day=String(d);}
      if(!f.hour&&!f.min&&p.birthTime){const[hh,mm]=p.birthTime.split(":").map(Number);n.hour=String(hh%12||12).padStart(2,"0");n.min=String(mm).padStart(2,"0");n.ampm=hh>=12?"PM":"AM";}
      if(!f.place&&p.birthPlace)n.place=toPlaceResult(p.birthPlace);
      return n;
    });
  });

  const generate=useCallback(async()=>{
    if(phase!=="form")return; // ignore double submits
    setError("");
    const day=+form.day, month=+form.month, year=+form.year;
    if(!form.firstName.trim()||!form.day||!form.month||!form.year){
      setError(i18n.t("birthChart.form.errFirstName"));
      return;
    }
    if(!isValidName(form.firstName)||(form.lastName.trim()&&!isValidName(form.lastName))){
      setError(NAME_FORMAT_MESSAGE);
      return;
    }
    const dt=new Date(year,month-1,day);
    if(dt.getFullYear()!==year||dt.getMonth()!==month-1||dt.getDate()!==day){
      setError(i18n.t("birthChart.form.errDate"));
      return;
    }
    if(dt>new Date()){
      setError(i18n.t("birthChart.form.errFuture"));
      return;
    }
    if(!!form.hour!==!!form.min){
      setError(i18n.t("birthChart.form.errTime"));
      return;
    }
    if(!form.place){
      setPlaceError(i18n.t("birthChart.form.errPlaceLong"));
      setError(i18n.t("birthChart.form.errPlace"));
      return;
    }
    setPlaceError(undefined);
    // Sign-in is asked for only once the form is complete (signed out: keep the form, then run this once).
    if(!requireSignIn(()=>{void generate();}))return;
    saveNew({fullName:[form.firstName.trim(),form.lastName.trim()].filter(Boolean).join(" "),gender:"",dateOfBirth:`${form.year}-${String(form.month).padStart(2,"0")}-${String(form.day).padStart(2,"0")}`,birthTime:form.hour&&form.min?`${String((+form.hour%12)+(form.ampm==="PM"?12:0)).padStart(2,"0")}:${String(form.min).padStart(2,"0")}`:"",birthTimeUnknown:false,birthPlace:form.place});
    const run=++runRef.current;
    setPhase("loading");
    const name=[form.firstName.trim(),form.lastName.trim()].filter(Boolean).join(" ");
    const dob=`${form.year}-${String(form.month).padStart(2,"0")}-${String(form.day).padStart(2,"0")}`;
    const lifePath=getLP(dob);
    const time=form.hour&&form.min?`${form.hour}:${form.min} ${form.ampm}`:"";
    // 12-hour form input -> 24-hour HH:mm for the calculation (12 AM = 00, 12 PM = 12).
    const time24=form.hour&&form.min?`${String((+form.hour%12)+(form.ampm==="PM"?12:0)).padStart(2,"0")}:${String(form.min).padStart(2,"0")}`:null;
    const pl=form.place;
    let kundali;
    try{
      kundali=await kundaliApi.calculate({
        dateOfBirth:dob,timeOfBirth:time24,timeUnknown:time24===null,
        ayanamsa:form.ayanamsa,
        place:{name:pl.name,admin1:pl.admin1,country:pl.country,latitude:pl.latitude,longitude:pl.longitude,timezone:pl.timezone},
      });
    }catch(e){
      if(run!==runRef.current)return;
      setError(e?.message||i18n.t("birthChart.form.errCalc"));
      setPhase("form");
      return;
    }
    if(run!==runRef.current)return; // user went back while loading
    // The Vedic Surya Rashi (sidereal Sun sign) drives the sign text and artwork. On a Sankranti date with no
    // birth time it can be either of two signs; the first is shown and the result says so.
    const zodiac=(kundali.sun.rashi||kundali.sun.candidates[0]).sign;
    setChartData({name,zodiac,lifePath,dob,time,place:pl,kundali});
    setPhase("results");
  },[form,phase]);

  return(
    <div className="bc-app">
      <Starfield/>
      <div className="nb" style={{width:700,height:700,top:"-250px",left:"-200px",background:"radial-gradient(circle,rgba(229,138,69,.1),transparent 70%)","--nd":"20s"} as CSSProperties}/>
      <div className="nb" style={{width:500,height:500,bottom:"5%",right:"-100px",background:"radial-gradient(circle,rgba(89,34,9,.1),transparent 70%)","--nd":"25s"} as CSSProperties}/>
      <div className="nb" style={{width:400,height:400,top:"40%",left:"35%",background:"radial-gradient(circle,rgba(89,34,9,.06),transparent 70%)","--nd":"30s"} as CSSProperties}/>

      {phase==="loading"&&<Loading name={[form.firstName,form.lastName].filter(Boolean).join(" ")}/>}

      <div className="content" style={{display:phase==="loading"?"none":"block"}}>
        {phase==="form"&&(
          <div className="bc-form" style={{maxWidth:720, margin:"0 auto", padding:"56px 24px 56px", fontFamily:"'DM Sans', system-ui, sans-serif"}}>
            <div style={{textAlign:"center", marginBottom:16}}>
              <div style={{display:"flex", alignItems:"center", justifyContent:"center", gap:16, marginBottom:12}}>
                <div className="bc-orn" style={{width:80, height:1, background:"linear-gradient(90deg, transparent, rgba(89,34,9,0.6))"}}></div>
                <div className="bc-eyebrow" style={{color:"#301607", fontStyle:"italic", whiteSpace:"nowrap"}}>
                  <span style={{color:"#592209"}}>✦</span> {FEATURES.birthChart.name} <span style={{color:"#592209"}}>✦</span>
                </div>
                <div className="bc-orn" style={{width:80, height:1, background:"linear-gradient(90deg, rgba(89,34,9,0.6), transparent)"}}></div>
              </div>
              <h1 className="bc-h1" style={{color:"#301607", marginBottom:10}}>
                {t("birthChart.form.heading1")}<br/><span style={{color:"#592209"}}>{t("birthChart.form.heading2")}</span>
              </h1>
              <p className="bc-sub" style={{color:"#301607", fontStyle:"italic", maxWidth:620, margin:"0 auto 4px"}}>{FEATURES.birthChart.subtitle}</p>
              <p className="bc-intro" style={{color:"#301607", fontStyle:"italic"}}>{t("birthChart.form.intro")}</p>
            </div>

            {error&&<div role="alert" style={{background:"rgba(248,113,113,0.08)", border:"1px solid rgba(248,113,113,0.3)", borderRadius:10, padding:"10px 16px", color:"#9B2C1D", fontSize:14, marginBottom:14, textAlign:"center"}}>⚠ {error}</div>}

            <div style={{display:"grid", gridTemplateColumns:"1fr 1fr", gap:14, marginBottom:4}}>
              <div>
                <label htmlFor="bc-first" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.firstName")}</label>
                <input id="bc-first" maxLength={60} autoComplete="given-name" className="bc-input" style={bcInputStyle} value={form.firstName} onChange={e=>up("firstName",cleanNameInput(e.target.value))} placeholder={t("birthChart.form.firstNamePh")}/>
              </div>
              <div>
                <label htmlFor="bc-last" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.lastName")} <span style={{opacity:0.6, fontWeight:400}}>{t("birthChart.form.optional")}</span></label>
                <input id="bc-last" maxLength={60} autoComplete="family-name" className="bc-input" style={bcInputStyle} value={form.lastName} onChange={e=>up("lastName", cleanNameInput(e.target.value))} placeholder={t("birthChart.form.lastNamePh")}/>
              </div>
            </div>

            <BcDivider/>

            <div className="grid grid-cols-3 gap-x-3 gap-y-3 sm:grid-cols-6 sm:gap-x-3" style={{marginBottom:4}}>
              <div>
                <label htmlFor="bc-day" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.day")}</label>
                <select id="bc-day" className="bc-input" style={bcInputStyle} value={form.day} onChange={e=>up("day",e.target.value)}>
                  <option value="">{t("birthChart.form.ddPh")}</option>{DAYS.map(d=><option key={d} value={d}>{String(d).padStart(2,"0")}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="bc-month" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.month")}</label>
                <select id="bc-month" className="bc-input" style={bcInputStyle} value={form.month} onChange={e=>up("month",e.target.value)}>
                  <option value="">{t("birthChart.form.mmPh")}</option>{MONTHS.map((m,i)=><option key={m} value={i+1}>{t(`birthChart.months.${i}`,{defaultValue:m})}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="bc-year" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.year")}</label>
                <select id="bc-year" className="bc-input" style={bcInputStyle} value={form.year} onChange={e=>up("year", e.target.value)}>
                  <option value="">{t("birthChart.form.yyyyPh")}</option>{YEARS.map(y=><option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            {/* time of birth: same grid row on sm+ (see wrapper below) */}
            <div className="contents">
              <div>
                <label htmlFor="bc-hour" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.hour")}</label>
                <select id="bc-hour" className="bc-input" style={bcInputStyle} value={form.hour} onChange={e=>up("hour",e.target.value)}>
                  <option value="">{t("birthChart.form.hhPh")}</option>{HOURS.map(h=><option key={h} value={h}>{h}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="bc-min" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.minute")}</label>
                <select id="bc-min" className="bc-input" style={bcInputStyle} value={form.min} onChange={e=>up("min",e.target.value)}>
                  <option value="">{t("birthChart.form.mmPh")}</option>{(form.min&&!MINS.includes(form.min)?[...MINS,form.min].sort():MINS).map(m=><option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="bc-ampm" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.period")}</label>
                <select id="bc-ampm" className="bc-input" style={bcInputStyle} value={form.ampm} onChange={e=>up("ampm",e.target.value)}>
                  <option value="AM">{t("birthChart.form.am")}</option><option value="PM">{t("birthChart.form.pm")}</option>
                </select>
              </div>
            </div>
            </div>
            <div style={{color:"#592209", fontStyle:"italic", fontSize:13, opacity:0.85, marginBottom:0, marginTop:8}}>{t("birthChart.form.timeHint")}</div>

            <BcDivider/>

            <div style={{marginBottom:14}}>
              <label htmlFor="bc-place" style={{display:"block", color:"#592209", fontWeight:600, fontSize:14, marginBottom:6}}>{t("birthChart.form.place")}</label>
              <LocationPicker value={form.place} onSelect={v=>up("place",v)} error={placeError} compactList hideChevron inputId="bc-place"/>
            </div>

            <details className="mb-5 rounded-xl border border-[#592209]/20 px-4 py-3 text-sm text-[#592209]">
              <summary className="cursor-pointer font-semibold">{t("birthChart.calculation.title")}</summary>
              <fieldset className="mt-3 space-y-3">
                <legend className="sr-only">{t("birthChart.calculation.ayanamsa")}</legend>
                {(["icrc", "sweph"] as const).map(mode => (
                  <div key={mode}>
                    <label className="flex items-center gap-2 font-medium">
                      <input type="radio" name="bc-ayanamsa" value={mode}
                        className="accent-[#592209]" checked={form.ayanamsa===mode}
                        aria-describedby={`bc-ayanamsa-${mode}`} onChange={()=>up("ayanamsa",mode)}/>
                      {t(`birthChart.calculation.${mode}`)}
                    </label>
                    <p id={`bc-ayanamsa-${mode}`} className="ml-5 mt-1 text-[#6B4A37]">
                      {t(`birthChart.calculation.${mode}Description`)}
                    </p>
                  </div>
                ))}
              </fieldset>
            </details>

            <button
              onClick={generate}
              className="bc-submit"
              style={{
                width:"100%", background:"#592209", border:"none", borderRadius:40,
                color:"#F5E9D6", fontWeight:700, letterSpacing:"0.05em", textTransform:"uppercase",
                cursor:"pointer", transition:"transform 0.2s ease, box-shadow 0.2s ease",
                boxShadow:"0 0 30px rgba(89,34,9,0.35)",
              }}
              onMouseOver={(e)=>{e.currentTarget.style.transform="translateY(-2px)"; e.currentTarget.style.boxShadow="0 0 40px rgba(255,126,71,0.5)";}}
              onMouseOut={(e)=>{e.currentTarget.style.transform="translateY(0)"; e.currentTarget.style.boxShadow="0 0 30px rgba(255,126,71,0.35)";}}
            >
              {t("birthChart.form.submit")}
            </button>
          </div>
        )}
        {phase==="results"&&chartData&&<Results data={chartData} onReset={()=>{setPhase("form");setChartData(null);setForm(emptyForm());}}/>}
        {(phase==="form"||phase==="results")&&<BirthChartEducation/>}
      </div>
    </div>
  );
}
