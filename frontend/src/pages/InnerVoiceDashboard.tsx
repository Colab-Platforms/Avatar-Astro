import { useBackOverride } from "@/context/NavigationContext";
import { useState, useEffect, useRef } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useGlossary } from "@/i18n/glossary";
import { intlTag } from "@/features/muhurat/format";
import AskDivyaSection from "@/features/guru/AskDivyaSection";
import FeatureFaq from "@/components/FeatureFaq";
import { FEATURES } from "@/data/featureCatalog";
import { useFeatureTitle } from "@/hooks/useFeatureTitle";
import { Link } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { requireSignIn } from "@/lib/authedFetch";
import { fetchInnerVoiceState, importLocalInnerVoice, saveDayScore, saveInnerVoiceProfile, savePracticeTicks } from "@/lib/innerVoiceState";
import { cleanNameInput, isValidBirthDate, isValidName, localToday } from "@/lib/inputRules";
import LocationPicker from "@/features/ratna/LocationPicker";
import type { PlaceResult } from "@/features/ratna/types";
import "@/features/ratna/ratna.css";
import { usePrefill } from "@/features/profile/usePrefill";
import { toPlaceResult } from "@/features/profile/profile";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from "recharts";
import { Activity, Bird, BookOpen, Bookmark, CalendarDays, Check, ChevronDown, Flame, HandHeart, Heart, HeartHandshake, Leaf, Lightbulb, MessageCircle, Moon, Music, Scale, Smile, Sparkles, Sun, Sunrise, Target, Timer, TreePine, Users, Utensils, VolumeX, Wind, type LucideIcon } from "lucide-react";
import { ACTIONS, EXTRA_ACTIONS, MAX_POINTS, bestStreak, computeDailyScore, currentStreak, lastSevenDays, localDateKey, pathToNextLevel, pointsFor, practicedDaysThisWeek, recentAverage, scoreMessage, tierFor, type ScoreEntry } from "@/lib/karmaScore";

/** An icon for each practice; purely visual. */
const ACTION_ICON: Record<string, LucideIcon> = {
  mantra: Sparkles,
  meditation: Moon,
  truth: Scale,
  feed: HeartHandshake,
  fast: Utensils,
  pooja: Sun,
  anger: Activity,
  charity: HandHeart,
  // extra practices
  surya: Sunrise, tulsi: Leaf, scripture: BookOpen, bhajan: Music, elders: Users, gratitude: Heart,
  kindword: MessageCircle, forgive: Smile, yoga: Wind, silence: VolumeX, birds: Bird, nature: TreePine,
};



const CSS = `
*{box-sizing:border-box;margin:0;padding:0;}
.ivd-app{min-height:100vh;background:#FFF8F3;color:#45232a;font-family:'DM Sans', system-ui, sans-serif;overflow-x:hidden;position:relative;}
.ivd-wrap{position:relative;z-index:1;max-width:1000px;margin:0 auto;padding:80px 28px 100px;}

.ivd-back{display:inline-flex;align-items:center;gap:7px;font-family:'DM Sans', system-ui, sans-serif;font-size:11px;letter-spacing:3px;color:#54202e;text-transform:uppercase;text-decoration:none;margin-bottom:32px;transition:color .3s;}
.ivd-back:hover{color:#54202e;}
.ivd-hdr{text-align:center;margin-bottom:44px;}
.ivd-eyebrow{font-family:'DM Sans', system-ui, sans-serif;font-size:11px;letter-spacing:5px;color:#54202e;text-transform:uppercase;margin-bottom:14px;}
.ivd-title{font-family:'DM Sans', system-ui, sans-serif;font-size:clamp(30px,5vw,48px);color:#54202e;text-shadow:0 0 40px rgba(84, 32, 46,.3);margin-bottom:10px;}
.ivd-sub{color:rgba(69, 35, 42,0.83);font-style:italic;font-size:19px;line-height:1.7;}

/* Setup form */
.ivd-setup{background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:24px;padding:36px;margin-bottom:32px;}
.ivd-setup-title{font-family:'DM Sans', system-ui, sans-serif;font-size:22px;color:#54202e;margin-bottom:8px;}
.ivd-setup-sub{font-family:'DM Sans', system-ui, sans-serif;font-size:10px;letter-spacing:2px;color:#45232a;text-transform:uppercase;margin-bottom:28px;}
.ivd-grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;}
@media(max-width:540px){.ivd-grid2{grid-template-columns:1fr;}}
.ivd-field label{font-family:'DM Sans', system-ui, sans-serif;font-size:10px;letter-spacing:2px;color:rgba(69, 35, 42,0.72);text-transform:uppercase;display:block;margin-bottom:9px;}
.ivd-input{width:100%;background:rgba(84, 32, 46,0.05);border:1px solid rgba(84, 32, 46,0.1);border-radius:12px;padding:13px 16px;color:#45232a;font-family:'DM Sans', system-ui, sans-serif;font-size:19px;outline:none;transition:border .3s;}
.ivd-input:focus{border-color:rgba(84, 32, 46,.5);}
.ivd-select{width:100%;background:#FFF8F3;border:1px solid rgba(84, 32, 46,0.1);border-radius:12px;padding:13px 16px;color:#45232a;font-family:'DM Sans', system-ui, sans-serif;font-size:19px;outline:none;cursor:pointer;}
.ivd-select option{background:#FFF8F3;}
.ivd-setup-btn{width:100%;background:#54202e;color:#FCEAE1;border:none;border-radius:13px;padding:17px;font-family:'DM Sans', system-ui, sans-serif;font-size:12px;letter-spacing:3px;text-transform:uppercase;cursor:pointer;font-weight:700;transition:all .3s;margin-top:8px;}
.ivd-setup-btn:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 10px 32px rgba(84, 32, 46,.38);}
.ivd-setup-btn:disabled{opacity:.55;cursor:not-allowed;}

/* Score ring */
.ivd-score-section{display:flex;align-items:center;justify-content:center;gap:44px;flex-wrap:wrap;margin-bottom:36px;}
.ivd-ring-wrap{position:relative;width:168px;height:168px;flex-shrink:0;}
.ivd-ring-svg{width:168px;height:168px;transform:rotate(-90deg);}
.ivd-ring-bg{fill:none;stroke:rgba(84, 32, 46,0.05);stroke-width:10;}
.ivd-ring-fill{fill:none;stroke-width:10;stroke-linecap:round;transition:stroke-dashoffset 1.2s ease;}
.ivd-ring-center{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;}
.ivd-ring-num{font-family:'DM Sans', system-ui, sans-serif;font-size:40px;color:#54202e;line-height:1;}
.ivd-ring-den{font-family:'DM Sans', system-ui, sans-serif;font-size:10px;letter-spacing:2px;color:rgba(69, 35, 42,0.72);margin-top:5px;}
.ivd-score-meta{max-width:300px;}
.ivd-score-name{font-family:'DM Sans', system-ui, sans-serif;font-size:18px;color:#45232a;margin-bottom:8px;}
.ivd-score-msg{font-size:18px;line-height:1.78;color:rgba(69, 35, 42,0.97);font-style:italic;}
.ivd-score-dasha{font-family:'DM Sans', system-ui, sans-serif;font-size:10px;color:#54202e;margin-top:10px;letter-spacing:1px;line-height:1.6;}

/* Breakdown */
.ivd-breakdown{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:24px;}
@media(max-width:540px){.ivd-breakdown{grid-template-columns:1fr 1fr;}}
.ivd-bk{background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:16px;padding:18px;text-align:center;}
.ivd-bk-icon{font-size:24px;margin-bottom:8px;}
.ivd-bk-val{font-family:'DM Sans', system-ui, sans-serif;font-size:26px;margin-bottom:4px;}
.ivd-bk-lbl{font-family:'DM Sans', system-ui, sans-serif;font-size:9px;letter-spacing:2px;color:#45232a;text-transform:uppercase;}

/* Actions card */
.ivd-actions-card{background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:22px;padding:30px;margin-bottom:24px;}
.ivd-card-title{font-family:'DM Sans', system-ui, sans-serif;font-size:22px;color:#54202e;margin-bottom:6px;}
.ivd-card-sub{font-family:'DM Sans', system-ui, sans-serif;font-size:10px;letter-spacing:2px;color:#45232a;text-transform:uppercase;margin-bottom:22px;}
.ivd-actions-list{display:flex;flex-direction:column;gap:11px;}
.ivd-action-row{display:flex;align-items:center;gap:16px;padding:14px 18px;background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:14px;transition:border .3s;}
.ivd-action-row.done{border-color:rgba(84, 32, 46,.25);background:rgba(84, 32, 46,.04);}
.ivd-action-check{width:26px;height:26px;border-radius:50%;border:1.5px solid rgba(84, 32, 46,0.3);cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:all .3s;}
.ivd-action-check.done{background:#FFF8F3;border-color:#54202e;color:#050510;font-size:13px;}
.ivd-action-check:not(.done):hover{border-color:rgba(84, 32, 46,.55);}
.ivd-action-name{flex:1;font-size:18px;color:rgba(69, 35, 42,1);}
.ivd-action-row.done .ivd-action-name{color:#45232a;text-decoration:line-through;}
.ivd-action-pts{font-family:'DM Sans', system-ui, sans-serif;font-size:10px;color:#54202e;}
.ivd-action-type{font-family:'DM Sans', system-ui, sans-serif;font-size:9px;letter-spacing:2px;text-transform:uppercase;border-radius:50px;padding:3px 11px;flex-shrink:0;}
.at-mantra{background:rgba(84, 32, 46,.12);border:1px solid rgba(84, 32, 46,.3);color:#54202e;}
.at-pooja{background:rgba(84, 32, 46,.1);border:1px solid rgba(84, 32, 46,.25);color:#54202e;}
.at-charity{background:rgba(84, 32, 46,.08);border:1px solid rgba(84, 32, 46,.22);color:#54202e;}
.at-fast{background:rgba(84, 32, 46,.08);border:1px solid rgba(84, 32, 46,.22);color:#805B58;}
.at-seva{background:rgba(84, 32, 46,.08);border:1px solid rgba(84, 32, 46,.22);color:#54202e;}
.ivd-save-btn{width:100%;background:#54202e;color:#FCEAE1;border:none;border-radius:13px;padding:16px;font-family:'DM Sans', system-ui, sans-serif;font-size:11px;letter-spacing:3px;text-transform:uppercase;cursor:pointer;font-weight:700;transition:all .3s;margin-top:18px;}
.ivd-save-btn:hover{transform:translateY(-2px);box-shadow:0 10px 30px rgba(84, 32, 46,.38);}
.ivd-saved{text-align:center;font-family:'DM Sans', system-ui, sans-serif;font-size:10px;letter-spacing:2px;color:#54202e;margin-top:10px;}

/* Transit */
.ivd-transit{background:rgba(84, 32, 46,.04);border:1px solid rgba(84, 32, 46,.18);border-radius:20px;padding:26px;margin-bottom:24px;}
.ivd-transit-title{font-family:'DM Sans', system-ui, sans-serif;font-size:11px;letter-spacing:3px;color:#54202e;text-transform:uppercase;margin-bottom:16px;}
.ivd-t-row{display:flex;gap:14px;align-items:flex-start;padding:11px 0;border-bottom:1px solid rgba(84, 32, 46,0.2);}
.ivd-t-row:last-child{border-bottom:none;}
.ivd-t-icon{font-size:20px;flex-shrink:0;margin-top:2px;}
.ivd-t-text{flex:1;font-size:17px;color:rgba(69, 35, 42,1);line-height:1.62;}
.ivd-t-text strong{color:#45232a;}
.ivd-t-tip{font-size:15px;color:#45232a;margin-top:4px;}
.ivd-t-impact{font-family:'DM Sans', system-ui, sans-serif;font-size:9px;letter-spacing:2px;border-radius:50px;padding:3px 11px;flex-shrink:0;}
.ti-pos{background:rgba(84, 32, 46,.08);border:1px solid rgba(84, 32, 46,.22);color:#54202e;}
.ti-neg{background:rgba(84, 32, 46,.08);border:1px solid rgba(84, 32, 46,.22);color:#54202e;}
.ti-neu{background:rgba(84, 32, 46,.08);border:1px solid rgba(84, 32, 46,.2);color:#54202e;}

/* Charts */
.ivd-chart{background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:20px;padding:26px;margin-bottom:24px;}
.recharts-polar-angle-axis-tick-value{font-family:'DM Sans', system-ui, sans-serif;font-size:11px;fill:rgba(84, 32, 46,0.1);}

/* History */
.ivd-history{background:rgba(84, 32, 46,0.2);border:1px solid rgba(84, 32, 46,0.2);border-radius:20px;padding:26px;}
.ivd-h-row{display:flex;align-items:center;gap:14px;padding:11px 0;border-bottom:1px solid rgba(84, 32, 46,0.2);}
.ivd-h-row:last-child{border-bottom:none;}
.ivd-h-date{font-family:'DM Sans', system-ui, sans-serif;font-size:10px;color:#45232a;min-width:70px;}
.ivd-h-bar{flex:1;height:5px;background:rgba(84, 32, 46,0.2);border-radius:3px;}
.ivd-h-fill{height:100%;border-radius:3px;background:#FCEAE1;}
.ivd-h-score{font-family:'DM Sans', system-ui, sans-serif;font-size:20px;color:#54202e;min-width:50px;text-align:right;}
.ivd-h-acts{font-family:'DM Sans', system-ui, sans-serif;font-size:9px;color:#54202e;text-align:right;}
.ivd-empty{text-align:center;color:rgba(69, 35, 42,0.72);font-style:italic;font-size:18px;padding:22px 0;}

/* ── Refreshed look: same chocolate / parchment / gold palette ── */
.ivd-hero{position:relative;display:flex;align-items:center;justify-content:center;gap:40px;flex-wrap:wrap;padding:34px 30px;margin-bottom:22px;border-radius:28px;background:linear-gradient(165deg,#FFF8F3 0%,#F8EBD6 100%);border:1px solid rgba(185, 111, 88,.55);box-shadow:0 22px 50px -28px rgba(84, 32, 46,.45),inset 0 0 0 6px rgba(255,251,243,.9),inset 0 0 0 7px rgba(185, 111, 88,.22);}
.ivd-hero .ivd-score-section{margin-bottom:0;gap:34px;}
.ivd-ring-bg{stroke:rgba(84, 32, 46,.12);}
.ivd-tier{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#54202e;background:#FCEAE1;border:1px solid rgba(185, 111, 88,.6);border-radius:50px;padding:5px 14px;margin-bottom:10px;}
.ivd-progress{margin-top:14px;max-width:320px;}
.ivd-progress-bar{height:8px;border-radius:6px;background:rgba(84, 32, 46,.12);overflow:hidden;}
.ivd-progress-fill{height:100%;border-radius:6px;background:linear-gradient(90deg,#B96F58,#54202e);transition:width .8s ease;}
.ivd-progress-lbl{font-size:12px;color:#805B58;margin-top:6px;line-height:1.5;}
.ivd-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:22px;}
@media(max-width:700px){.ivd-stats{grid-template-columns:repeat(2,minmax(0,1fr));}}
.ivd-stat{background:#FFF8F3;border:1px solid rgba(185, 111, 88,.4);border-radius:18px;padding:16px 14px;text-align:center;box-shadow:0 8px 22px -18px rgba(84, 32, 46,.5);transition:transform .25s,box-shadow .25s;}
.ivd-stat:hover{transform:translateY(-3px);box-shadow:0 14px 28px -18px rgba(84, 32, 46,.55);}
.ivd-stat-ico{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:50%;background:#FCEAE1;color:#54202e;margin-bottom:8px;box-shadow:inset 0 0 0 1px rgba(84, 32, 46,.12);}
.ivd-stat-val{font-size:28px;font-weight:600;color:#54202e;line-height:1.1;}
.ivd-stat-lbl{font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#805B58;margin-top:4px;}
.ivd-stat-note{font-size:11px;color:#805B58;margin-top:3px;}

.ivd-week{background:#FFF8F3;border:1px solid rgba(185, 111, 88,.4);border-radius:20px;padding:20px 22px;margin-bottom:22px;}
.ivd-week-row{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;margin-top:14px;}
.ivd-day{display:flex;flex-direction:column;align-items:center;gap:6px;}
.ivd-day-dot{width:100%;max-width:46px;aspect-ratio:1;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;border:1.5px dashed rgba(84, 32, 46,.25);color:#805B58;background:transparent;}
.ivd-day-dot.on{border:none;color:#FFF8F3;background:linear-gradient(135deg,#B96F58,#54202e);}
.ivd-day.today .ivd-day-dot{box-shadow:0 0 0 3px rgba(185, 111, 88,.45);}
.ivd-day-lbl{font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:#805B58;}

.ivd-actions-card{background:#FFF8F3;border:1px solid rgba(185, 111, 88,.4);box-shadow:0 12px 30px -24px rgba(84, 32, 46,.5);}
.ivd-actions-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}
@media(max-width:700px){.ivd-actions-list{grid-template-columns:1fr;}}
.ivd-action-row{background:#FFF8F3;border:1px solid rgba(84, 32, 46,.16);border-radius:16px;padding:14px 16px;gap:12px;cursor:pointer;transition:transform .2s,border-color .2s,background .2s;}
.ivd-action-row:hover{transform:translateY(-2px);border-color:rgba(185, 111, 88,.7);}
.ivd-action-row.done{background:#F2EAD7;border-color:rgba(79,122,69,.55);}
.ivd-action-ico{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:50%;background:#FCEAE1;color:#54202e;flex:none;}
.ivd-action-row.done .ivd-action-ico{background:#E1EBD8;color:#4F7A45;}
.ivd-action-check{width:26px;height:26px;color:#fff;}
.ivd-action-check.done{background:#4F7A45;border-color:#4F7A45;color:#fff;}
.ivd-action-name{font-size:15px;line-height:1.4;}
.ivd-action-meta{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;align-items:center;}
.ivd-chip{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;color:#54202e;background:#FCEAE1;border:1px solid rgba(185, 111, 88,.5);border-radius:50px;padding:2px 10px;}
.ivd-chip.soft{font-weight:500;color:#805B58;background:transparent;border-color:rgba(84, 32, 46,.2);}
.ivd-save-row{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-top:18px;}
.ivd-save-btn{width:auto;flex:1 1 220px;margin-top:0;display:inline-flex;align-items:center;justify-content:center;gap:8px;}
.ivd-save-state{font-size:12px;color:#805B58;}
.ivd-save-state.ok{color:#4F7A45;font-weight:600;}

.ivd-advice{background:linear-gradient(160deg,#FFF6E6 0%,#F8EBD6 100%);border:1px solid rgba(185, 111, 88,.6);border-radius:24px;padding:26px 26px 22px;margin-bottom:22px;box-shadow:0 16px 40px -26px rgba(84, 32, 46,.5);}
.ivd-advice-head{display:flex;align-items:center;gap:12px;margin-bottom:6px;}
.ivd-advice-head .ivd-stat-ico{margin:0;}
.ivd-goal{background:#FFF8F3;border:1px dashed rgba(185, 111, 88,.8);border-radius:16px;padding:14px 16px;margin:14px 0;font-size:15px;line-height:1.6;color:#45232a;}
.ivd-goal strong{color:#54202e;}
.ivd-sugg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:6px;}
@media(max-width:800px){.ivd-sugg{grid-template-columns:1fr;}}
.ivd-sg{display:flex;flex-direction:column;gap:8px;background:#FFF8F3;border:1px solid rgba(84, 32, 46,.16);border-radius:16px;padding:14px 16px;}
.ivd-sg-name{font-size:14px;font-weight:600;color:#45232a;line-height:1.4;}
.ivd-sg-why{font-size:12px;color:#805B58;line-height:1.5;flex:1;}
.ivd-sg-gain{font-size:12px;color:#4F7A45;font-weight:600;}
.ivd-sg-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid #54202e;background:#54202e;color:#FCEAE1;border-radius:50px;padding:7px 14px;font-size:12px;font-weight:600;cursor:pointer;transition:transform .2s;}
.ivd-sg-btn:hover{transform:translateY(-1px);}
.ivd-tips{list-style:none;margin:14px 0 0;padding:0;display:flex;flex-direction:column;gap:8px;}
.ivd-tips li{display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.6;color:#805B58;}
.ivd-tips svg{flex:none;margin-top:3px;color:#B9722F;}

.ivd-chart,.ivd-history{background:#FFF8F3;border:1px solid rgba(185, 111, 88,.4);box-shadow:0 12px 30px -24px rgba(84, 32, 46,.5);}
.ivd-chart{margin-bottom:22px;}
.ivd-h-bar{background:rgba(84, 32, 46,.12);height:7px;}
.ivd-h-fill{background:linear-gradient(90deg,#B96F58,#54202e);}
.ivd-h-date{color:#805B58;}
.ivd-h-acts{color:#805B58;}
.ivd-empty{color:#805B58;}

/* ── Premium look: warm parchment page, deep-brown hero, two-column layout, soft entrance ── */
.ivd-app{background:radial-gradient(900px 520px at 0% 0%,rgba(233,196,106,.30),transparent 62%),radial-gradient(820px 520px at 100% 8%,rgba(217,137,95,.20),transparent 62%),radial-gradient(900px 620px at 50% 100%,rgba(233,196,106,.24),transparent 62%),#FFF8F3;}
.ivd-wrap{max-width:1180px;padding:84px 32px 110px;}
@media(max-width:600px){.ivd-wrap{padding:76px 16px 90px;}}
.ivd-hdr{margin-bottom:34px;}
.ivd-eyebrow{display:inline-flex;align-items:center;gap:12px;color:#8E4F43;font-weight:600;}
.ivd-eyebrow::before,.ivd-eyebrow::after{content:"";width:34px;height:1px;background:linear-gradient(90deg,transparent,#B96F58);}
.ivd-eyebrow::after{transform:scaleX(-1);}
.ivd-title{text-shadow:none;letter-spacing:.5px;}
.ivd-orn{display:flex;align-items:center;justify-content:center;gap:10px;margin:10px auto 14px;}
.ivd-orn span{width:70px;height:1px;background:linear-gradient(90deg,transparent,#B96F58);}
.ivd-orn span:last-child{transform:scaleX(-1);}
.ivd-orn i{width:9px;height:9px;transform:rotate(45deg);background:linear-gradient(135deg,#E9C46A,#B96F58);box-shadow:0 0 0 3px rgba(233,196,106,.28);}
.ivd-avatar{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;margin-right:10px;border-radius:50%;font-style:normal;font-size:14px;font-weight:700;color:#FBF1DC;background:linear-gradient(135deg,#7A3515,#54202e);box-shadow:0 0 0 2px #fff,0 0 0 3px rgba(184,137,43,.6);vertical-align:middle;}

/* setup / profile card */
.ivd-setup{max-width:820px;margin:0 auto 32px;background:linear-gradient(165deg,#FFF8F3 0%,#F8EBD6 100%);border:1px solid rgba(184,137,43,.45);border-radius:28px;box-shadow:0 24px 54px -32px rgba(84, 32, 46,.5),inset 0 0 0 6px rgba(255,251,243,.9),inset 0 0 0 7px rgba(185, 111, 88,.2);}
.ivd-setup-sub{color:#805B58;letter-spacing:1.5px;}
.ivd-input,.ivd-select{background:#fff;border:1px solid rgba(84, 32, 46,.18);font-size:17px;box-shadow:0 1px 0 rgba(84, 32, 46,.04);}
.ivd-input:focus,.ivd-select:focus{border-color:#B96F58;box-shadow:0 0 0 3px rgba(184,137,43,.22);}
.ivd-setup-btn,.ivd-save-btn{background:linear-gradient(90deg,#54202e,#7A3515);box-shadow:0 12px 26px -14px rgba(84, 32, 46,.7);}

/* hero */
.ivd-hero{padding:36px 40px;border-radius:30px;overflow:hidden;color:#FCEAE1;background:radial-gradient(120% 150% at 0% 0%,#8A3F18 0%,#54202e 46%,#3A1406 100%);border:1px solid rgba(233,196,106,.5);box-shadow:0 34px 64px -34px rgba(58,20,6,.85),inset 0 0 0 1px rgba(255,255,255,.07);}
.ivd-hero::before{content:"";position:absolute;right:-90px;top:-90px;width:300px;height:300px;border-radius:50%;border:1px solid rgba(233,196,106,.28);box-shadow:0 0 0 40px rgba(233,196,106,.05),0 0 0 80px rgba(233,196,106,.04);pointer-events:none;}
.ivd-hero::after{content:"";position:absolute;left:-70px;bottom:-110px;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,rgba(233,196,106,.28),transparent 70%);pointer-events:none;}
.ivd-hero .ivd-score-section{position:relative;z-index:1;gap:44px;}
.ivd-ring-wrap,.ivd-ring-svg{width:196px;height:196px;}
.ivd-hero .ivd-ring-bg{stroke:rgba(255,255,255,.16);}
.ivd-hero .ivd-ring-fill{filter:drop-shadow(0 0 8px rgba(233,196,106,.5));}
.ivd-hero .ivd-ring-num{font-size:52px;font-weight:600;color:#FFF4EC;}
.ivd-hero .ivd-ring-den{color:rgba(252, 234, 225,.75);}
.ivd-hero-date{font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#E9C46A;margin-bottom:10px;}
.ivd-hero .ivd-score-meta{max-width:420px;}
.ivd-hero .ivd-tier{background:rgba(255,255,255,.12);border-color:rgba(233,196,106,.6);color:#FFE9B8;}
.ivd-hero .ivd-score-name{font-size:22px;color:#FFF7E3;}
.ivd-hero .ivd-score-msg{color:rgba(255,247,227,.92);font-size:17px;}
.ivd-hero .ivd-score-dasha{color:#F1D9A0;font-size:12px;letter-spacing:1px;}
.ivd-hero .ivd-progress{max-width:100%;}
.ivd-hero .ivd-progress-bar{background:rgba(255,255,255,.16);height:9px;}
.ivd-hero .ivd-progress-fill{background:linear-gradient(90deg,#D9A38F,#B96F58);box-shadow:0 0 12px rgba(233,196,106,.6);}
.ivd-hero .ivd-progress-lbl{color:rgba(252, 234, 225,.85);}
@media(max-width:600px){.ivd-hero{padding:28px 20px;}.ivd-ring-wrap,.ivd-ring-svg{width:170px;height:170px;}}

/* stats */
.ivd-stat{position:relative;overflow:hidden;}
.ivd-stat::before{content:"";position:absolute;inset:0 0 auto 0;height:3px;background:linear-gradient(90deg,#E9C46A,#D9895F);}
.ivd-stat-ico{background:linear-gradient(135deg,#FCEAE1,#F3D68E);color:#54202e;box-shadow:inset 0 0 0 1px rgba(184,137,43,.35);}

/* two columns on wide screens */
.ivd-main{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:22px;align-items:start;margin-bottom:22px;}
.ivd-col{display:flex;flex-direction:column;gap:22px;min-width:0;}
.ivd-col>*{margin-bottom:0 !important;}
.ivd-main .ivd-actions-list{grid-template-columns:1fr;}
.ivd-main .ivd-sugg{grid-template-columns:1fr;}
@media(max-width:980px){.ivd-main{grid-template-columns:1fr;}}
.ivd-lower{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px;margin-bottom:22px;}
.ivd-lower>*{margin-bottom:0 !important;}
.ivd-lower>*:only-child{grid-column:1/-1;}
@media(max-width:860px){.ivd-lower{grid-template-columns:1fr;}}

/* section headers with an icon */
.ivd-sec{display:flex;align-items:center;gap:12px;margin-bottom:18px;}
.ivd-sec .ivd-card-title,.ivd-sec .ivd-card-sub{margin:0 !important;}
.ivd-sec-ico{display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:12px;flex:none;color:#54202e;background:linear-gradient(135deg,#FCEAE1,#F3D68E);box-shadow:inset 0 0 0 1px rgba(184,137,43,.4);}
.ivd-actions-card,.ivd-week,.ivd-chart,.ivd-history{border-radius:24px;}
.ivd-actions-card{background:linear-gradient(180deg,#FFF8F3,#FFF8EA);}
.ivd-action-row{padding:15px 16px;}
.ivd-action-row:hover{box-shadow:0 12px 24px -18px rgba(84, 32, 46,.6);}
.ivd-action-check{border:2px solid #B9722F;background:#fff;}
.ivd-action-check:not(.done){color:transparent;}
.ivd-action-row.done{background:linear-gradient(135deg,#F3F7EC,#E9F1DE);}
.ivd-action-name{font-size:15px;font-weight:500;}
.ivd-day-dot{border-color:rgba(184,137,43,.5);}
.ivd-day-dot.on{background:linear-gradient(135deg,#F2B35E,#7A3515);box-shadow:0 6px 14px -8px rgba(84, 32, 46,.8);}
.ivd-advice{background:linear-gradient(160deg,#FFF6E0 0%,#F7E2B4 100%);border-color:rgba(184,137,43,.65);}
.ivd-goal{border-style:solid;border-color:rgba(184,137,43,.5);background:#FFF8F3;}
.ivd-sg{transition:transform .2s,box-shadow .2s;}
.ivd-sg:hover{transform:translateY(-2px);box-shadow:0 12px 22px -18px rgba(84, 32, 46,.7);}
.ivd-sg-btn{background:linear-gradient(90deg,#54202e,#7A3515);}
.ivd-h-row:hover{background:rgba(233,196,106,.12);border-radius:10px;}

/* extra practices and the suggested tag */
.ivd-more-btn{display:flex;width:100%;align-items:center;justify-content:center;gap:8px;margin-top:14px;padding:11px 14px;border-radius:14px;border:1px dashed rgba(184,137,43,.7);background:#FFF8E6;color:#54202e;font-size:13px;font-weight:600;cursor:pointer;transition:background .2s,border-color .2s;}
.ivd-more-btn:hover{background:#FCEAE1;border-color:#B96F58;}
.ivd-more-btn svg{transition:transform .25s;}
.ivd-more-btn svg.open{transform:rotate(180deg);}
.ivd-more-count{margin-left:4px;padding:1px 9px;border-radius:50px;background:#E1EBD8;color:#3F6636;font-size:11px;}
.ivd-extra{margin-top:16px;animation:ivd-rise .35s ease both;}
/* the optional practices are shown two across and a little more compact, so the list stays short */
.ivd-main .ivd-extra .ivd-actions-list{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}
.ivd-extra .ivd-action-row{padding:11px 12px;gap:9px;}
.ivd-extra .ivd-action-ico{display:none;}
.ivd-extra .ivd-action-name{font-size:14px;}
.ivd-extra .ivd-action-check{width:24px;height:24px;}
@media(max-width:520px){.ivd-main .ivd-extra .ivd-actions-list{grid-template-columns:1fr;}}
.ivd-action-row.suggested{border-color:#B96F58;background:linear-gradient(135deg,#FFF8E2,#FDEFC6);box-shadow:0 10px 22px -18px rgba(138,100,20,.8);}
.ivd-chip.suggested{background:linear-gradient(90deg,#D9A38F,#EBB660);border-color:#B96F58;color:#54202e;}
@media(prefers-reduced-motion:reduce){.ivd-extra{animation:none;}.ivd-more-btn svg{transition:none;}}

/* soft entrance; nothing waits on it */
@keyframes ivd-rise{from{opacity:0;transform:translateY(14px);}to{opacity:1;transform:none;}}
.ivd-wrap>*{animation:ivd-rise .6s ease both;}
.ivd-wrap>*:nth-child(2){animation-delay:.05s;}.ivd-wrap>*:nth-child(3){animation-delay:.1s;}.ivd-wrap>*:nth-child(4){animation-delay:.15s;}
.ivd-wrap>*:nth-child(5){animation-delay:.2s;}.ivd-wrap>*:nth-child(6){animation-delay:.25s;}.ivd-wrap>*:nth-child(7){animation-delay:.3s;}
@media(prefers-reduced-motion:reduce){.ivd-wrap>*{animation:none;}.ivd-sg,.ivd-stat,.ivd-action-row{transition:none;}}

/* Loading */
.ivd-loader-wrap{display:flex;align-items:center;justify-content:center;min-height:60vh;flex-direction:column;gap:18px;}
.ivd-spin{width:52px;height:52px;border:2px solid rgba(84, 32, 46,.15);border-top-color:#54202e;border-radius:50%;animation:spin 1s linear infinite;}
@keyframes spin{to{transform:rotate(360deg);}}
.ivd-ltxt{font-family:'DM Sans', system-ui, sans-serif;font-size:11px;letter-spacing:3px;color:#54202e;text-transform:uppercase;}

/* ── Spacing and alignment pass (page-scoped): compact top and bottom, one content width, tighter header ── */
.ivd-wrap{padding:52px 32px 32px;}
@media(max-width:600px){.ivd-wrap{padding:60px 16px 26px;}}
.ivd-hdr{margin-bottom:22px;}
.ivd-eyebrow{margin-bottom:10px;}
.ivd-orn{margin:6px auto 10px;}
.ivd-title{margin-bottom:6px;}
.ivd-setup{max-width:860px;padding:28px 32px;margin-bottom:0;}
.ivd-setup-sub{margin-bottom:20px;}
@media(max-width:600px){.ivd-setup{padding:20px 16px;}.ivd-setup-sub{margin-bottom:16px;}}
`;

const ZODIAC = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
const NAKSHATRA = ["Ashwini","Bharani","Krittika","Rohini","Mrigashira","Ardra","Punarvasu","Pushya","Ashlesha","Magha","Purva Phalguni","Uttara Phalguni","Hasta","Chitra","Swati","Vishakha","Anuradha","Jyeshtha","Mula","Purva Ashadha","Uttara Ashadha","Shravana","Dhanishtha","Shatabhisha","Purva Bhadrapada","Uttara Bhadrapada","Revati"];
const DASHAS = ["Sun Dasha","Moon Dasha","Mars Dasha","Rahu Dasha","Jupiter Dasha","Saturn Dasha","Mercury Dasha","Ketu Dasha","Venus Dasha"];

function StarCanvas() {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let W=window.innerWidth, H=window.innerHeight; canvas.width=W; canvas.height=H;
    const stars = Array.from({length:180},()=>({ x:Math.random()*W, y:Math.random()*H, r:Math.random()*1.4+0.2, opacity:Math.random()*0.5+0.1, speed:Math.random()*0.001+0.0005, phase:Math.random()*Math.PI*2 }));
    const shoots=[]; const spawnShoot=()=>shoots.push({ x:Math.random()*W*0.8, y:Math.random()*H*0.4, len:Math.random()*160+80, speed:Math.random()*3+2, angle:Math.PI/5+Math.random()*0.3, life:1 });
    let t=0,shootTimer=0,raf;
    const frame=()=>{ ctx.clearRect(0,0,W,H); t+=0.016; shootTimer+=0.016;
      if(shootTimer>3.5+Math.random()*3){spawnShoot();shootTimer=0;}
      stars.forEach(s=>{ const op=s.opacity*(0.6+0.4*Math.sin(t*s.speed*60+s.phase)); ctx.beginPath(); ctx.arc(s.x,s.y,s.r,0,Math.PI*2); ctx.fillStyle=`rgba(255,255,255,${op})`; ctx.fill(); });
      for(let i=shoots.length-1;i>=0;i--){ const s=shoots[i]; s.x+=Math.cos(s.angle)*s.speed; s.y+=Math.sin(s.angle)*s.speed; s.life-=0.008; if(s.life<=0){shoots.splice(i,1);continue;} const tx=s.x-Math.cos(s.angle)*s.len,ty=s.y-Math.sin(s.angle)*s.len; const g=ctx.createLinearGradient(tx,ty,s.x,s.y); g.addColorStop(0,`rgba(84, 32, 46,0)`); g.addColorStop(0.6,`rgba(84, 32, 46,${s.life*0.5})`); g.addColorStop(1,`rgba(255,255,255,${s.life*0.9})`); ctx.beginPath(); ctx.moveTo(tx,ty); ctx.lineTo(s.x,s.y); ctx.strokeStyle=g; ctx.lineWidth=1.5; ctx.stroke(); ctx.beginPath(); ctx.arc(s.x,s.y,2.5,0,Math.PI*2); ctx.fillStyle=`rgba(255,255,255,${s.life*0.8})`; ctx.fill(); }
      raf=requestAnimationFrame(frame); };
    raf=requestAnimationFrame(frame);
    const resize=()=>{W=window.innerWidth;H=window.innerHeight;canvas.width=W;canvas.height=H;};
    window.addEventListener("resize",resize);
    return ()=>{cancelAnimationFrame(raf);window.removeEventListener("resize",resize);};
  },[]);
  return <canvas ref={canvasRef} style={{position:"fixed",inset:0,zIndex:0,pointerEvents:"none"}} />;
}

function ScoreRing({ score }: { score: number }) {
  const { t } = useTranslation();
  const r=68, circ=2*Math.PI*r;
  const offset=circ-(score/100)*circ;
  return (
    <div className="ivd-ring-wrap" role="img" aria-label={t("innerVoice.dashboard.ringAria", { score })}>
      <svg className="ivd-ring-svg" viewBox="0 0 168 168">
        <defs>
          <linearGradient id="ivd-ring-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#D9A38F"/><stop offset="100%" stopColor="#B96F58"/></linearGradient>
        </defs>
        <circle className="ivd-ring-bg" cx="84" cy="84" r={r}/>
        <circle className="ivd-ring-fill" cx="84" cy="84" r={r} stroke="url(#ivd-ring-grad)" strokeDasharray={circ} strokeDashoffset={offset}/>
      </svg>
      <div className="ivd-ring-center">
        <div className="ivd-ring-num">{score}</div>
        <div className="ivd-ring-den">/ 100</div>
      </div>
    </div>
  );
}

export default function InnerVoiceDashboard() {
  useFeatureTitle(FEATURES.karmaScore);
  const { t, i18n } = useTranslation();
  const { g } = useGlossary();
  const loc = (): string => ((i18n.language || "en") === "en" ? "en-IN" : intlTag());
  const featName = t("features.karma-score.name", { defaultValue: FEATURES.karmaScore.name });
  const actName = (a: { id: string; name: string }): string => t(`innerVoice.dashboard.action.${a.id}`, { defaultValue: a.name });
  const TIER_KEYS: Record<string, string> = { "Getting started": "gettingStarted", "Steady": "steady", "Strong": "strong", "Full practice": "fullPractice" };
  const tierName = (label: string): string => t(`innerVoice.dashboard.tier.${TIER_KEYS[label] ?? "unknown"}`, { defaultValue: label });
  const MSG_KEYS: Record<string, string> = {
    "Nothing logged yet today. Tick the practices you have done to see your score.": "none",
    "A gentle start. Even one small practice is worth keeping up.": "gentle",
    "Steady effort today. Consistency matters more than any single day.": "steady",
    "A strong day of practice. Notice how it feels, and carry that into tomorrow.": "strong",
    "A full day of mindful practice. Remember that the aim is steadiness, not a perfect score.": "full",
  };
  const scoreMsg = (score: number, completed: number): string => { const en = scoreMessage(score, completed); return t(`innerVoice.dashboard.message.${MSG_KEYS[en] ?? "unknown"}`, { defaultValue: en }); };
  const signedIn = useAuthStore((s) => s.isAuthenticated);
  // Inner Voice answers, ticks and saved scores are kept on the server (see lib/innerVoiceState.ts).
  const [profile, setProfile] = useState<{reason:string;sign:string;nakshatra:string;dasha:string}|null>(null);
  const [loaded, setLoaded] = useState(false);
  const accountName = useAuthStore((s) => (s.user as {firstName?:string}|null)?.firstName ?? "");
  const [syncError, setSyncError] = useState(false);
  // `place` is the real place chosen from the searchable list; `pob` keeps its name (and any older typed text).
  const [form, setForm] = useState<{name:string;dob:string;pob:string;place:PlaceResult|null;reason:string;sign:string;nakshatra:string;dasha:string}>({name:"",dob:"",pob:"",place:null,reason:"",sign:"",nakshatra:"",dasha:""});
  // Name, date of birth and birthplace come from the saved central profile when this form is empty. Moon sign, nakshatra,
  // dasha and the reason are Inner Voice's own answers and are never taken from, or saved to, the central profile.
  // The answers are saved to the user's account; nothing on this page is sent to the AI.
  const [prefilled, setPrefilled] = useState(false);
  const { saveNew } = usePrefill(["name", "dateOfBirth", "birthPlace"], (p) => {
    let used = false;
    setForm((f) => {
      const n = { ...f };
      if (!f.name && p.fullName && p.fullName.length <= 60) { n.name = p.fullName; used = true; }
      if (!f.dob && p.dateOfBirth) { n.dob = p.dateOfBirth; used = true; }
      if (!f.place && !f.pob && p.birthPlace) { n.place = toPlaceResult(p.birthPlace); n.pob = n.place!.label; used = true; }
      return n;
    });
    if (used) setPrefilled(true);
  });
  const [editing, setEditing] = useState(false); // reopen the profile form after it has been saved once
  // While the saved answers are being edited, Back closes the editor instead of leaving the dashboard.
  useBackOverride(editing && profile ? () => { setEditing(false); window.scrollTo({ top: 0 }); } : null, [editing, !!profile]);
  const [history, setHistory] = useState<ScoreEntry[]>([]);
  const [today,setToday]=useState(()=>localDateKey());
  const [done, setDone] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [showMore, setShowMore] = useState(false);

  // Load from the server once signed in; data an older version kept in this browser is copied up first.
  useEffect(()=>{
    if(!signedIn) return;
    let live=true;
    (async()=>{
      await importLocalInnerVoice();
      try{
        const s=await fetchInnerVoiceState(localDateKey());
        if(!live) return;
        setProfile(s.profile.exists?{reason:s.profile.reason,sign:s.profile.sign,nakshatra:s.profile.nakshatra,dasha:s.profile.dasha}:null);
        setHistory(s.history); setDone(s.done); setShowMore(EXTRA_ACTIONS.some(a=>s.done.includes(a.id))); setSyncError(false);
      }catch{ if(live) setSyncError(true); }
      if(live) setLoaded(true);
    })();
    return()=>{ live=false; };
  },[signedIn]);

  // The page can stay open past midnight: when the date changes, start the new day with that day's own ticks
  // instead of carrying yesterday's over.
  useEffect(()=>{
    const id=setInterval(()=>{ const k=localDateKey(); setToday(prev=>{ if(prev===k) return prev; setDone([]); fetchInnerVoiceState(k).then(s=>{ setDone(s.done); setHistory(s.history); }).catch(()=>{}); setSaved(false); return k; }); },30_000);
    return()=>clearInterval(id);
  },[]);

  useEffect(()=>{ const s=document.createElement("style"); s.textContent=CSS; document.head.appendChild(s); return()=>{ document.head.removeChild(s); }; },[]);

  // A name of letters only, and (when given) a real date of birth that is not in the future.
  const setupDobBad=!!form.dob&&!isValidBirthDate(form.dob);
  const setupOk=isValidName(form.name)&&!setupDobBad;
  // The name shown is the one entered here, or the account name; it is kept in the central profile, not here.
  const displayName=(form.name||accountName||t("guru.sidebar.seeker")).trim();
  const saveProfile=()=>{ if(!setupOk) return; saveNew({fullName:form.name,gender:"",dateOfBirth:form.dob,birthTime:"",birthTimeUnknown:false,birthPlace:form.place}); const p={reason:form.reason.trim(),sign:form.sign,nakshatra:form.nakshatra,dasha:form.dasha}; setProfile(p); setEditing(false); saveInnerVoiceProfile(p).then(()=>setSyncError(false)).catch(()=>setSyncError(true)); };
  // Name, birth date and place stay as filled from the central profile; the Inner Voice answers come from the server.
  const openEditor=()=>{ setForm(f=>({...f,reason:profile?.reason??"",sign:profile?.sign??"",nakshatra:profile?.nakshatra??"",dasha:profile?.dasha??""})); setEditing(true); };

  const toggleAction=(id:string)=>{ if(!requireSignIn()) return; const key=localDateKey(); const next=done.includes(id)?done.filter(d=>d!==id):[...done,id]; setDone(next); setSaved(false); savePracticeTicks(key,next).then(()=>setSyncError(false)).catch(()=>setSyncError(true)); };

  const behaviorPts=pointsFor(done);
  const composite=computeDailyScore(done);
  const weekAvg=recentAverage(history,7);
  const savedToday=history.find(e=>e.date===today);
  const unsaved=!savedToday||savedToday.composite!==composite;
  const streak=currentStreak(history);
  const best=bestStreak(history);
  const week=lastSevenDays(history);
  const practiced=practicedDaysThisWeek(history);
  const weekSaved=week.filter(d=>d.score!==null).length;
  const tier=tierFor(composite);
  const path=pathToNextLevel(done);
  const longDate=new Date(today+"T00:00:00").toLocaleDateString(loc(),{weekday:"long",day:"numeric",month:"long"});
  // The practices named in the goal are tagged in the list itself, so there is one place to tick them.
  const suggestedIds=new Set(path?path.steps.map(x=>x.id):[]);
  const extrasDone=EXTRA_ACTIONS.filter(a=>done.includes(a.id)).length;
  const tierProgress=tier.next?Math.round(((composite-tier.min)/(tier.next.min-tier.min))*100):100;

  // The server works out the score from the ticks and returns it; that is what is shown and kept.
  const saveToday=()=>{ if(!requireSignIn()) return; saveDayScore(localDateKey(),done).then(entry=>{ setHistory(h=>[entry,...h.filter(e=>e.date!==entry.date)].slice(0,60)); setSaved(true); setSyncError(false); }).catch(()=>setSyncError(true)); };

  const renderRow=(a:(typeof ACTIONS)[number])=>{ const Icon=ACTION_ICON[a.id]??Sparkles; const on=done.includes(a.id); const sug=!on&&suggestedIds.has(a.id); return (
              <div key={a.id} className={`ivd-action-row${on?" done":""}${sug?" suggested":""}`} onClick={()=>toggleAction(a.id)}>
                <span className="ivd-action-ico"><Icon size={18} aria-hidden="true" /></span>
                <div style={{flex:1,minWidth:0}}>
                  <div className="ivd-action-name">{actName(a)}</div>
                  <div className="ivd-action-meta">
                    <span className="ivd-chip">{t("innerVoice.dashboard.ptsChip", { pts: a.pts })}</span>
                    <span className="ivd-chip soft"><Timer size={11} aria-hidden="true" /> {a.minutes===0?t("innerVoice.dashboard.throughDay"):t("innerVoice.dashboard.approxMin", { count: a.minutes })}</span>
                    {sug&&<span className="ivd-chip suggested"><Sparkles size={11} aria-hidden="true" /> {t("innerVoice.dashboard.suggested")}</span>}
                  </div>
                </div>
                <div role="checkbox" aria-checked={on} aria-label={actName(a)} tabIndex={0} className={`ivd-action-check${on?" done":""}`} onClick={e=>{ e.stopPropagation(); toggleAction(a.id); }} onKeyDown={e=>{ if(e.key===" "||e.key==="Enter"){ e.preventDefault(); toggleAction(a.id); } }}>{on&&<Check size={14} aria-hidden="true" />}</div>
              </div>
  ); };

  const lineData=[...history].reverse().slice(-14).map(e=>({date:e.date.slice(5),score:e.composite}));

  if(!signedIn) return (
    <div className="ivd-app"><style>{CSS}</style><StarCanvas />
      <div className="ivd-wrap">
        <div className="ivd-hdr"><div className="ivd-eyebrow">{t("innerVoice.dashboard.eyebrow")}</div><h1 className="ivd-title">{featName}</h1><div className="ivd-orn" aria-hidden="true"><span/><i/><span/></div><p className="ivd-sub">{t("innerVoice.dashboard.intro")}</p></div>
        <div className="ivd-setup">
          <div className="ivd-setup-title">{t("innerVoice.dashboard.signIn.title")}</div>
          <div className="ivd-setup-sub">{t("innerVoice.dashboard.signIn.body")}</div>
          <button className="ivd-setup-btn" onClick={()=>requireSignIn()}>{t("innerVoice.dashboard.signIn.button")}</button>
        </div>
      </div>
    </div>
  );

  if(!loaded) return (
    <div className="ivd-app"><style>{CSS}</style><StarCanvas />
      <div className="ivd-wrap"><div className="ivd-setup" role="status"><div className="ivd-setup-sub">{t("common.loading", { defaultValue: "Loading…" })}</div></div></div>
    </div>
  );

  if(!profile||editing) return (
    <div className="ivd-app"><style>{CSS}</style><StarCanvas />
      <div className="ivd-wrap">
        <div className="ivd-hdr"><div className="ivd-eyebrow">{t("innerVoice.dashboard.setup.eyebrow")}</div><h1 className="ivd-title">{featName}</h1><div className="ivd-orn" aria-hidden="true"><span/><i/><span/></div><p className="ivd-sub">{t("innerVoice.dashboard.intro")}</p></div>
        <div className="ivd-setup">
          <div className="ivd-setup-title">{t("innerVoice.dashboard.setup.title")}</div>
          <div className="ivd-setup-sub">{t("innerVoice.dashboard.setup.body")}</div>
          {prefilled && !editing && <p role="status" data-testid="iv-prefilled" style={{fontSize:13,color:"#805B58",margin:"0 2px 12px"}}>{t("savedProfile.innerVoiceNote")}</p>}
          <div className="ivd-grid2">
            <div className="ivd-field"><label>{t("innerVoice.dashboard.setup.name")}</label><input className="ivd-input" placeholder={t("innerVoice.dashboard.setup.namePlaceholder")} maxLength={60} value={form.name} onChange={e=>setForm(f=>({...f,name:cleanNameInput(e.target.value)}))}/></div>
            <div className="ivd-field"><label>{t("innerVoice.dashboard.setup.dob")}</label><input className="ivd-input" type="date" min="1900-01-01" max={localToday()} value={form.dob} onChange={e=>setForm(f=>({...f,dob:e.target.value}))} aria-invalid={setupDobBad}/>{setupDobBad&&<p role="alert" style={{fontSize:13,color:"#9B2C1D",margin:"6px 2px 0"}}>Please enter a real date of birth that is not in the future.</p>}</div>
            <div className="ivd-field"><label id="ivd-pob-label">{t("innerVoice.dashboard.setup.pob")}</label>
              <LocationPicker value={form.place} onSelect={(place)=>setForm(f=>({...f,place,pob:place?place.label:f.pob}))}/>
              {!form.place&&form.pob&&<p style={{fontSize:12,color:"#805B58",margin:"6px 2px 0"}}>{t("innerVoice.dashboard.setup.savedAs", { place: form.pob })}</p>}
            </div>
            <div className="ivd-field"><label>{t("innerVoice.dashboard.setup.moonSign")}</label><select className="ivd-select" value={form.sign} onChange={e=>setForm(f=>({...f,sign:e.target.value}))}><option value="">{t("innerVoice.dashboard.setup.select")}</option>{ZODIAC.map(s=><option key={s} value={s}>{g("rashi", s)}</option>)}</select></div>
            <div className="ivd-field"><label>{t("innerVoice.dashboard.setup.nakshatra")}</label><select className="ivd-select" value={form.nakshatra} onChange={e=>setForm(f=>({...f,nakshatra:e.target.value}))}><option value="">{t("innerVoice.dashboard.setup.select")}</option>{NAKSHATRA.map(n=><option key={n} value={n}>{g("nakshatra", n)}</option>)}</select></div>
          </div>
          <div className="ivd-field" style={{marginBottom:18}}><label>{t("innerVoice.dashboard.setup.reason")}</label><textarea className="ivd-input" rows={3} maxLength={200} placeholder={t("innerVoice.dashboard.setup.reasonPlaceholder")} value={form.reason} onChange={e=>setForm(f=>({...f,reason:e.target.value}))} style={{resize:"vertical",fontSize:16}}/></div>
          <button className="ivd-setup-btn" onClick={saveProfile} disabled={!setupOk}>{profile?t("innerVoice.dashboard.setup.save"):t("innerVoice.dashboard.setup.start")}</button>
          {profile&&<button type="button" className="ivd-setup-btn" style={{background:"transparent",color:"#54202e",border:"1px solid rgba(84, 32, 46,.3)",marginTop:10}} onClick={()=>setEditing(false)}>{t("innerVoice.dashboard.setup.cancel")}</button>}
        </div>
      </div>
    </div>
  );

  return (
    <div className="ivd-app"><style>{CSS}</style><StarCanvas />
      <div className="ivd-wrap">
        <div className="ivd-hdr"><div className="ivd-eyebrow">{t("innerVoice.dashboard.eyebrow")}</div><h1 className="ivd-title">{featName}</h1><div className="ivd-orn" aria-hidden="true"><span/><i/><span/></div><p className="ivd-sub"><span className="ivd-avatar" aria-hidden="true">{displayName.charAt(0).toUpperCase()}</span>{displayName}{profile.sign ? ` · ${g("rashi", profile.sign)}`:""}</p>
          {profile.reason&&<p className="ivd-sub" style={{fontSize:15,marginTop:4}}>{t("innerVoice.dashboard.intention", { text: profile.reason })}</p>}
          {syncError&&<p className="ivd-sub" role="alert" style={{fontSize:13,marginTop:6,color:"#9a3412"}}>{t("innerVoice.dashboard.syncError")}</p>}
          <button type="button" className="ivd-chip" style={{marginTop:12,cursor:"pointer"}} onClick={openEditor}>{t("innerVoice.dashboard.editProfile")}</button></div>

        <div className="ivd-hero">
          <div className="ivd-score-section">
            <ScoreRing score={composite}/>
            <div className="ivd-score-meta">
              <div className="ivd-hero-date">{longDate}</div>
              <span className="ivd-tier"><Sparkles size={13} aria-hidden="true" /> {tierName(tier.label)}</span>
              <div className="ivd-score-name">{t("innerVoice.dashboard.todayScore")}</div>
              <div className="ivd-score-msg">{scoreMsg(composite,done.length)}</div>
              <div className="ivd-score-dasha">{t("innerVoice.dashboard.pointsSummary", { points: behaviorPts, max: MAX_POINTS })} · {t(done.length===1?"innerVoice.dashboard.practiceDone.one":"innerVoice.dashboard.practiceDone.other", { count: done.length })}</div>
              {tier.next ? (
                <div className="ivd-progress">
                  <div className="ivd-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={tierProgress} aria-label={t("innerVoice.dashboard.progressAria", { level: tierName(tier.next.label) })}><div className="ivd-progress-fill" style={{width:`${tierProgress}%`}}/></div>
                  <div className="ivd-progress-lbl">{t(tier.next.min-composite===1?"innerVoice.dashboard.toNext.one":"innerVoice.dashboard.toNext.other", { count: tier.next.min-composite, level: tierName(tier.next.label), min: tier.next.min })}</div>
                </div>
              ) : (
                <div className="ivd-progress"><div className="ivd-progress-lbl">{t("innerVoice.dashboard.topLevel")}</div></div>
              )}
            </div>
          </div>
        </div>

        <div className="ivd-stats">
          <div className="ivd-stat"><span className="ivd-stat-ico"><Target size={18} aria-hidden="true" /></span><div className="ivd-stat-val">{behaviorPts}</div><div className="ivd-stat-lbl">{t("innerVoice.dashboard.stats.pointsToday")}</div></div>
          <div className="ivd-stat"><span className="ivd-stat-ico"><Flame size={18} aria-hidden="true" /></span><div className="ivd-stat-val">{streak}</div><div className="ivd-stat-lbl">{t("innerVoice.dashboard.stats.streak")}</div><div className="ivd-stat-note">{t("innerVoice.dashboard.stats.best", { best })}</div></div>
          <div className="ivd-stat"><span className="ivd-stat-ico"><CalendarDays size={18} aria-hidden="true" /></span><div className="ivd-stat-val">{weekAvg===null?"–":weekAvg}</div><div className="ivd-stat-lbl">{t("innerVoice.dashboard.stats.avg")}</div><div className="ivd-stat-note">{t(weekSaved===1?"innerVoice.dashboard.stats.savedDays.one":"innerVoice.dashboard.stats.savedDays.other", { count: weekSaved })}</div></div>
          <div className="ivd-stat"><span className="ivd-stat-ico"><Bookmark size={18} aria-hidden="true" /></span><div className="ivd-stat-val">{history.length}</div><div className="ivd-stat-lbl">{t("innerVoice.page.daysSaved")}</div></div>
        </div>

        <div className="ivd-main">
          <div className="ivd-col">
        <div className="ivd-actions-card">
          <div className="ivd-sec"><span className="ivd-sec-ico"><Sparkles size={18} aria-hidden="true" /></span><div><div className="ivd-card-title">{t("innerVoice.dashboard.practices.title")}</div>
          <div className="ivd-card-sub">{t("innerVoice.dashboard.practices.sub")}</div></div></div>
          <div className="ivd-actions-list">
            {ACTIONS.map(renderRow)}
          </div>

          <button type="button" className="ivd-more-btn" aria-expanded={showMore} aria-controls="ivd-extra" onClick={()=>setShowMore(v=>!v)}>
            <ChevronDown size={16} aria-hidden="true" className={showMore?"open":""} />
            {showMore?t("innerVoice.dashboard.practices.fewer"):t("innerVoice.dashboard.practices.more", { count: EXTRA_ACTIONS.length })}
            {!showMore&&extrasDone>0&&<span className="ivd-more-count">{t("innerVoice.dashboard.practices.extrasDone", { count: extrasDone })}</span>}
          </button>
          {showMore&&(
            <div id="ivd-extra" className="ivd-extra">
              <div className="ivd-card-sub" style={{margin:"4px 0 10px"}}>{t("innerVoice.dashboard.practices.extraIntro")}</div>
              <div className="ivd-actions-list">
                {EXTRA_ACTIONS.map(renderRow)}
              </div>
            </div>
          )}
          <div className="ivd-save-row">
            <button className="ivd-save-btn" onClick={saveToday}><Bookmark size={15} aria-hidden="true" /> {t("innerVoice.dashboard.save.button")}</button>
            {saved||!unsaved
              ? <span className="ivd-save-state ok" role="status">{t("innerVoice.dashboard.save.saved", { score: savedToday?.composite ?? composite })}</span>
              : <span className="ivd-save-state" role="status">{savedToday?t("innerVoice.dashboard.save.changed", { score: savedToday.composite }):t("innerVoice.dashboard.save.notSaved")}</span>}
          </div>
        </div>

          </div>
          <div className="ivd-col">
        <div className="ivd-week" aria-label={t("innerVoice.dashboard.week.aria")}>
          <div className="ivd-sec" style={{marginBottom:4}}><span className="ivd-sec-ico"><CalendarDays size={18} aria-hidden="true" /></span><div><div className="ivd-card-title">{t("innerVoice.dashboard.week.title")}</div>
          <div className="ivd-card-sub">{t("innerVoice.dashboard.week.sub", { count: practiced })}</div></div></div>
          <div className="ivd-week-row">
            {week.map(d=>(
              <div key={d.date} className={`ivd-day${d.isToday?" today":""}`}>
                <div className={`ivd-day-dot${(d.score??0)>0?" on":""}`} title={d.score===null?t("innerVoice.dashboard.week.notSaved"):t("innerVoice.dashboard.week.score", { score: d.score })}>{d.score===null?"":d.score}</div>
                <div className="ivd-day-lbl">{new Date(d.date+"T00:00:00").toLocaleDateString(loc(),{weekday:"short"})}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="ivd-advice" data-testid="karma-advice">
          <div className="ivd-advice-head">
            <span className="ivd-stat-ico"><Lightbulb size={18} aria-hidden="true" /></span>
            <div><div className="ivd-card-title" style={{marginBottom:0}}>{t("innerVoice.dashboard.advice.title")}</div><div className="ivd-card-sub" style={{marginBottom:0}}>{t("innerVoice.dashboard.advice.sub")}</div></div>
          </div>

          {path ? (
            <div className="ivd-goal" data-testid="karma-goal">
              <Trans i18nKey="innerVoice.dashboard.advice.goal" values={{ target: tierName(path.target.label), min: path.target.min, after: path.scoreAfter, suggested: t("innerVoice.dashboard.suggested") }} components={{ b: <strong />, steps: <>{path.steps.map((s,i)=>(<span key={s.id}>{i>0?(i===path.steps.length-1?t("innerVoice.dashboard.advice.and"):t("innerVoice.dashboard.advice.comma")):""}<strong>{actName(s)}</strong> (+{s.gain})</span>))}</> }} />
            </div>
          ) : composite>=85 ? (
            <div className="ivd-goal">{t("innerVoice.dashboard.advice.almost")}</div>
          ) : null}

          <ul className="ivd-tips">
            {done.length===0 && <li><Sparkles size={15} aria-hidden="true" /><span>{t("innerVoice.dashboard.advice.start")}</span></li>}
            {streak===0 && done.length>0 && <li><Flame size={15} aria-hidden="true" /><span>{t("innerVoice.dashboard.advice.streakInfo")}</span></li>}
            {streak>0 && <li><Flame size={15} aria-hidden="true" /><span>{t("innerVoice.dashboard.advice.streakNow", { count: streak })}{streak<best?t("innerVoice.dashboard.advice.streakBest", { best }):""}</span></li>}
            {practiced<7 && weekSaved>0 && <li><CalendarDays size={15} aria-hidden="true" /><span>{t("innerVoice.dashboard.advice.practiced", { count: practiced })}</span></li>}
          </ul>
        </div>

          </div>
        </div>

        <div className="ivd-lower">
        {lineData.length>1 && (
          <div className="ivd-chart">
            <div className="ivd-sec"><span className="ivd-sec-ico"><Activity size={18} aria-hidden="true" /></span><div><div className="ivd-card-title">{t("innerVoice.dashboard.trend.title")}</div>
            <div className="ivd-card-sub">{t("innerVoice.dashboard.trend.sub")}</div></div></div>
            <ResponsiveContainer width="100%" height={230}>
              <LineChart data={lineData}>
                <XAxis dataKey="date" tick={{fill:"#805B58",fontSize:11,fontFamily:"'DM Sans', system-ui, sans-serif"}} axisLine={false} tickLine={false}/>
                <YAxis domain={[0,100]} tick={{fill:"#805B58",fontSize:11}} axisLine={false} tickLine={false}/>
                <Tooltip contentStyle={{background:"#FFF8F3",border:"1px solid rgba(84, 32, 46,.3)",borderRadius:12,fontFamily:"'DM Sans', system-ui, sans-serif",fontSize:11}}/>
                <Line type="monotone" dataKey="score" stroke="#54202e" strokeWidth={2} dot={{fill:"#54202e",r:3}}/>
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="ivd-history">
          <div className="ivd-sec"><span className="ivd-sec-ico"><Bookmark size={18} aria-hidden="true" /></span><div><div className="ivd-card-title">{t("innerVoice.dashboard.history.title")}</div>
          <div className="ivd-card-sub">{t("innerVoice.dashboard.history.sub")}</div></div></div>
          {history.length===0 ? <div className="ivd-empty">{t("innerVoice.dashboard.history.empty")}</div> :
            history.slice(0,15).map(e=>(
              <div key={e.date} className="ivd-h-row">
                <div className="ivd-h-date">{new Date(e.date+"T00:00:00").toLocaleDateString(loc(),{day:"numeric",month:"short"})}</div>
                <div className="ivd-h-bar"><div className="ivd-h-fill" style={{width:`${e.composite}%`}}/></div>
                <div><div className="ivd-h-score">{e.composite}</div><div className="ivd-h-acts">{t("innerVoice.dashboard.history.practices", { count: e.actionsCompleted ?? 0 })}</div></div>
              </div>
            ))}
        </div>
        </div>
      <AskDivyaSection feature="karmaScore" context={`Today's Karma Sankhya: ${composite}/100 from ${done.length} practices (${behaviorPts} points; ${MAX_POINTS} is a full score).`} />
      <FeatureFaq feature="karmaScore" />
      </div>
    </div>
  );
}
