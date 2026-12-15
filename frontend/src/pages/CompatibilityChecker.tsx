// import { useState, useEffect, useRef, useCallback } from "react";
// import { useBackOverride } from "../context/NavigationContext";

// const fontLink = document.createElement("link");
// fontLink.rel = "stylesheet";
// fontLink.href = "https://fonts.googleapis.com/css2?family=Cinzel+Decorative:wght@400;700;900&family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400&family=Space+Mono:wght@400;700&display=swap";
// document.head.appendChild(fontLink);

// const css = `
//   :root {
//     --void: #03010a;
//     --deep: #07030f;
//     --nebula: #F5DCD0;
//     --aurora-1: #54202e;
//     --aurora-2: #54202e;
//     --aurora-3: #54202e;
//     --gold: #54202e;
//     --stardust: rgba(84, 32, 46,0.05);
//     --glass: rgba(84, 32, 46,0.05);
//     --glass-border: rgba(84, 32, 46,0.2);
//     --font-display: 'DM Sans', system-ui, sans-serif;
//     --font-body: 'DM Sans', system-ui, sans-serif;
//     --font-mono: 'DM Sans', system-ui, sans-serif;
//   }
//   * { box-sizing: border-box; margin: 0; padding: 0; }
//   .universe-app {
//     min-height: 100vh; background: var(--void); color: #45232a;
//     font-family: var(--font-body); font-size: 18px; overflow-x: hidden; position: relative;
//   }
//   .starfield { position: fixed; inset: 0; pointer-events: none; z-index: 0; overflow: hidden; }
//   .star { position: absolute; border-radius: 50%; background: rgba(84, 32, 46,0.25); animation: twinkle var(--d,3s) ease-in-out infinite; animation-delay: var(--delay,0s); opacity: var(--op,0.6); }
//   @keyframes twinkle { 0%,100%{opacity:var(--op,0.6);transform:scale(1);}50%{opacity:0.1;transform:scale(0.5);} }
//   .nebula-blob { position: fixed; border-radius: 50%; filter: blur(80px); pointer-events: none; z-index: 0; animation: drift 20s ease-in-out infinite alternate; }
//   @keyframes drift { from{transform:translate(0,0) scale(1);}to{transform:translate(40px,30px) scale(1.1);} }
//   .content { position: relative; z-index: 1; }
//   .header { text-align: center; padding: 60px 20px 40px; }
//   .header-tag { font-family: var(--font-mono); font-size: 11px; letter-spacing: 6px; color: var(--aurora-3); text-transform: uppercase; margin-bottom: 16px; opacity: 0.8; }
//   .header h1 { font-family: var(--font-display); font-size: clamp(22px,4vw,44px); font-weight: 900; background: linear-gradient(135deg,var(--gold) 0%,var(--aurora-2) 40%,var(--aurora-1) 80%,var(--aurora-3) 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; line-height: 1.2; margin-bottom: 12px; }
//   .header p { color: #45232a; font-size: 17px; font-style: italic; letter-spacing: 0.5px; }
//   .form-container { max-width: 900px; margin: 0 auto; padding: 0 20px 60px; }
//   .persons-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 32px; }
//   @media(max-width:680px){.persons-grid{grid-template-columns:1fr;}}
//   .person-card { background: var(--glass); border: 1px solid var(--glass-border); border-radius: 20px; padding: 28px 24px; backdrop-filter: blur(16px); position: relative; overflow: hidden; transition: border-color 0.3s, box-shadow 0.3s; }
//   .person-card::before { content:''; position:absolute; inset:0; background:var(--grad); opacity:0.04; pointer-events:none; }
//   .person-card:hover { border-color: rgba(84, 32, 46,0.3); box-shadow: 0 0 40px rgba(84, 32, 46,0.15); }
//   .card-title { font-family: var(--font-display); font-size: 13px; letter-spacing: 2px; margin-bottom: 20px; display: flex; align-items: center; gap: 10px; }
//   .card-icon { font-size: 20px; }
//   .field { margin-bottom: 16px; }
//   .field label { font-family: var(--font-mono); font-size: 10px; letter-spacing: 3px; color: rgba(69, 35, 42,1); text-transform: uppercase; display: block; margin-bottom: 6px; }
//   .field input,.field select { width:100%; background:rgba(84, 32, 46,0.05); border:1px solid rgba(84, 32, 46,0.05); border-radius:10px; padding:11px 14px; color:#45232a; font-family:var(--font-body); font-size:16px; outline:none; transition:border 0.3s,box-shadow 0.3s; -webkit-appearance:none; }
//   .field input:focus,.field select:focus { border-color:var(--aurora-1); box-shadow:0 0 0 3px rgba(84, 32, 46,0.15); }
//   .field input::placeholder { color:rgba(69, 35, 42,0.75); }
//   .field select option { background:#FFF8F3; }
//   .date-row { display:grid; grid-template-columns:2fr 2fr 3fr; gap:8px; }
//   .time-row { display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; }
//   .place-wrap { position:relative; }
//   .place-dropdown { position:absolute; top:calc(100% + 6px); left:0; right:0; background:#FFF8F3; border:1px solid rgba(84, 32, 46,0.4); border-radius:10px; z-index:100; overflow:hidden; box-shadow:0 20px 60px rgba(84, 32, 46,0.2); }
//   .place-item { padding:10px 14px; cursor:pointer; font-size:15px; color:#45232a; transition:background 0.2s; border-bottom:1px solid rgba(84, 32, 46,0.05); }
//   .place-item:hover { background:rgba(84, 32, 46,0.08); }
//   .place-item small { display:block; font-size:12px; color:#45232a; margin-top:2px; font-family:var(--font-mono); }
//   .submit-btn { display:block; width:100%; max-width:400px; margin:0 auto; padding:18px 40px; background:linear-gradient(135deg,var(--aurora-1),var(--aurora-2)); border:none; border-radius:50px; color:#FCEAE1; font-family:var(--font-display); font-size:14px; letter-spacing:2px; cursor:pointer; position:relative; overflow:hidden; transition:transform 0.2s,box-shadow 0.3s; text-transform:uppercase; }
//   .submit-btn:hover { transform:translateY(-2px); box-shadow:0 20px 60px rgba(84, 32, 46,0.4); }
//   .submit-btn:active { transform:translateY(0); }
//   .submit-btn:disabled { opacity:0.5; cursor:not-allowed; transform:none; }
//   .loading-screen { position:fixed; inset:0; background:var(--void); z-index:200; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:32px; }
//   .loading-cosmos { width:180px; height:180px; position:relative; }
//   .orbit-ring { position:absolute; border-radius:50%; border:1px solid transparent; animation:orbit-spin linear infinite; }
//   .orbit-ring:nth-child(1){inset:0;border-color:rgba(84, 32, 46,0.5);animation-duration:4s;}
//   .orbit-ring:nth-child(2){inset:20px;border-color:rgba(84, 32, 46,0.5);animation-duration:3s;animation-direction:reverse;}
//   .orbit-ring:nth-child(3){inset:40px;border-color:rgba(84, 32, 46,0.5);animation-duration:5s;}
//   .orbit-dot { position:absolute; width:8px; height:8px; border-radius:50%; top:-4px; left:50%; transform:translateX(-50%); }
//   @keyframes orbit-spin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
//   .orbit-center { position:absolute; inset:60px; border-radius:50%; background:radial-gradient(circle,var(--aurora-1),var(--aurora-2)); display:flex; align-items:center; justify-content:center; font-size:24px; animation:pulse-glow 2s ease-in-out infinite; }
//   @keyframes pulse-glow{0%,100%{box-shadow:0 0 20px rgba(84, 32, 46,0.5);}50%{box-shadow:0 0 60px rgba(84, 32, 46,0.8),0 0 100px rgba(84, 32, 46,0.4);}}
//   .loading-steps { display:flex; flex-direction:column; gap:10px; text-align:center; }
//   .loading-step { font-family:var(--font-mono); font-size:12px; letter-spacing:2px; color:#45232a; transition:color 0.5s,opacity 0.5s; display:flex; align-items:center; gap:10px; justify-content:center; }
//   .loading-step.active { color:var(--aurora-3); text-shadow:0 0 20px var(--aurora-3); }
//   .loading-step.done { color:var(--gold); }
//   .step-dot { width:6px; height:6px; border-radius:50%; background:currentColor; flex-shrink:0; }
//   .results { max-width: 1000px; margin: 0 auto; padding: 20px 20px 80px; }

//   /* ── COUPLE HEADER — LARGE VISIBLE NAMES ── */
//   .couple-header { text-align:center; padding:50px 20px 44px; }
//   .couple-names {
//     font-family: var(--font-display);
//     font-size: clamp(16px, 3.5vw, 48px);
//     background: linear-gradient(135deg,var(--gold) 0%,var(--aurora-2) 45%,var(--aurora-1) 80%,var(--aurora-3) 100%);
//     -webkit-background-clip: text;
//     -webkit-text-fill-color: transparent;
//     background-clip: text;
//     margin-bottom: 16px;
//     display: block;
//     filter: drop-shadow(0 0 28px rgba(84, 32, 46,0.5));
//     line-height: 1.3;
//     white-space: nowrap;
//     overflow: hidden;
//     text-overflow: ellipsis;
//     max-width: 100%;
//   }
//   .couple-sub { font-family:var(--font-mono); font-size:12px; letter-spacing:4px; color:rgba(69, 35, 42,0.9); text-transform:uppercase; display:block; }

//   /* ── SCORE CIRCLE ── */
//   .score-hero { display:flex; justify-content:center; margin-bottom:48px; }
//   .score-circle-wrap { text-align:center; }
//   .score-circle { width:200px; height:200px; display:grid; place-items:center; margin:0 auto 16px; position:relative; }
//   .score-svg { width:200px; height:200px; transform:rotate(-90deg); position:absolute; top:0; left:0; }
//   .score-track { fill:none; stroke:rgba(84, 32, 46,0.05); stroke-width:10; }
//   .score-fill { fill:none; stroke-width:10; stroke-linecap:round; stroke:url(#scoreGrad); }
//   .score-inner { display:flex; flex-direction:column; align-items:center; justify-content:center; position:relative; z-index:10; }
//   .score-num { font-family:var(--font-display); font-size:54px; font-weight:900; color:#54202e; line-height:1; display:block; text-shadow:0 0 32px rgba(84, 32, 46,0.7); }
//   .score-pct { font-family:var(--font-mono); font-size:18px; color:rgba(69, 35, 42,1); margin-top:4px; display:block; }
//   .score-label { font-family:var(--font-display); font-size:15px; letter-spacing:2px; color:var(--gold); margin-bottom:4px; }
//   .score-tag { font-family:var(--font-mono); font-size:11px; letter-spacing:3px; color:#45232a; text-transform:uppercase; }
//   .section-head { font-family:var(--font-display); font-size:13px; letter-spacing:3px; color:var(--aurora-3); text-transform:uppercase; margin-bottom:20px; display:flex; align-items:center; gap:12px; }
//   .section-head::after { content:''; flex:1; height:1px; background:linear-gradient(to right,rgba(84, 32, 46,0.08),transparent); }
//   .cards-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); gap:16px; margin-bottom:40px; }

//   /* ── COMPAT CARD — HOVER GLOW ── */
//   .compat-card {
//     background: var(--glass);
//     border: 1px solid var(--glass-border);
//     border-radius: 16px;
//     padding: 20px;
//     backdrop-filter: blur(12px);
//     transition: transform 0.32s ease, border-color 0.32s ease, box-shadow 0.32s ease;
//     position: relative;
//     overflow: hidden;
//     cursor: pointer;
//   }
//   .compat-card::after {
//     content: "";
//     position: absolute;
//     inset: 0;
//     opacity: 0;
//     transition: opacity 0.35s ease;
//     z-index: 0;
//     pointer-events: none;
//     border-radius: 16px;
//     background: var(--hov, linear-gradient(135deg,rgba(84, 32, 46,0.08),rgba(84, 32, 46,0.08)));
//   }
//   .compat-card:hover::after { opacity: 1; }
//   .compat-card:hover {
//     transform: translateY(-8px) scale(1.025);
//     border-color: rgba(84, 32, 46,0.3);
//     box-shadow: 0 24px 70px var(--hov-shadow, rgba(84, 32, 46,.45)), 0 0 50px rgba(84, 32, 46,.2);
//   }
//   .compat-card > * { position: relative; z-index: 1; }

//   .card-head { display:flex; align-items:center; gap:10px; margin-bottom:14px; }
//   .card-emoji { font-size:22px; }
//   .card-name { font-family:var(--font-display); font-size:12px; letter-spacing:1px; color:#45232a; flex:1; }
//   .card-score-num { font-family:var(--font-mono); font-size:18px; font-weight:700; color:var(--gold); }
//   .prog-bar { height:6px; background:rgba(84, 32, 46,0.2); border-radius:3px; overflow:hidden; margin-bottom:8px; }
//   .prog-fill { height:100%; border-radius:3px; background:var(--bar-color,linear-gradient(to right,var(--aurora-1),var(--aurora-2))); transition:width 1.5s cubic-bezier(0.4,0,0.2,1); width:0; }
//   .prog-fill.animate { width:var(--target-width,0%); }
//   .prog-label { display:flex; justify-content:space-between; font-family:var(--font-mono); font-size:10px; color:#45232a; letter-spacing:1px; }
//   .sub-metrics { display:flex; flex-direction:column; gap:10px; }
//   .sub-metric-row { display:flex; align-items:center; gap:10px; }
//   .sub-metric-label { font-size:13px; color:rgba(69, 35, 42,1); width:130px; flex-shrink:0; font-style:italic; }
//   .sub-metric-bar { flex:1; height:4px; background:rgba(84, 32, 46,0.2); border-radius:2px; overflow:hidden; }
//   .sub-metric-fill { height:100%; border-radius:2px; background:var(--fill-c,var(--aurora-3)); transition:width 1.8s cubic-bezier(0.4,0,0.2,1); width:0; }
//   .sub-metric-fill.animate { width:var(--w,0%); }
//   .sub-metric-val { font-family:var(--font-mono); font-size:11px; color:var(--fill-c,var(--aurora-3)); width:32px; text-align:right; }
//   .insight-box { background:rgba(84, 32, 46,0.08); border:1px solid rgba(84, 32, 46,0.25); border-radius:12px; padding:14px 16px; margin-top:12px; font-size:14px; font-style:italic; color:#45232a; line-height:1.6; }
//   .insight-label { font-family:var(--font-mono); font-size:9px; letter-spacing:3px; color:var(--aurora-1); text-transform:uppercase; margin-bottom:6px; }
//   .planet-row { display:grid; grid-template-columns:repeat(auto-fill,minmax(100px,1fr)); gap:12px; margin-bottom:40px; }
//   .planet-item { background:var(--glass); border:1px solid var(--glass-border); border-radius:14px; padding:14px 10px; text-align:center; backdrop-filter:blur(8px); transition:transform 0.2s; }
//   .planet-item:hover { transform:translateY(-4px); }
//   .planet-symbol { font-size:28px; margin-bottom:6px; }
//   .planet-name { font-family:var(--font-mono); font-size:9px; letter-spacing:2px; color:#45232a; text-transform:uppercase; margin-bottom:6px; }
//   .planet-score { font-family:var(--font-display); font-size:16px; color:var(--gold); }
//   .timeline { position:relative; padding:20px 0 20px 30px; margin-bottom:40px; }
//   .timeline::before { content:''; position:absolute; left:8px; top:0; bottom:0; width:2px; background:linear-gradient(to bottom,var(--aurora-1),var(--aurora-2),var(--aurora-3)); }
//   .tl-item { position:relative; margin-bottom:20px; padding-left:20px; }
//   .tl-dot { position:absolute; left:-26px; top:6px; width:12px; height:12px; border-radius:50%; background:var(--dot-c,var(--aurora-1)); border:2px solid var(--void); box-shadow:0 0 12px var(--dot-c,var(--aurora-1)); }
//   .tl-phase { font-family:var(--font-mono); font-size:10px; letter-spacing:2px; color:var(--dot-c,var(--aurora-1)); text-transform:uppercase; margin-bottom:3px; }
//   .tl-desc { font-size:14px; color:rgba(69, 35, 42,1); font-style:italic; }
//   .flags-grid { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:40px; }
//   @media(max-width:600px){.flags-grid{grid-template-columns:1fr;}}
//   .flags-col { background:var(--glass); border:1px solid var(--glass-border); border-radius:16px; padding:20px; }
//   .flags-col-title { font-family:var(--font-mono); font-size:10px; letter-spacing:3px; text-transform:uppercase; margin-bottom:14px; }
//   .flag-item { display:flex; align-items:flex-start; gap:10px; margin-bottom:10px; font-size:14px; color:#45232a; font-style:italic; }
//   .flag-icon { flex-shrink:0; font-size:16px; }
//   .ai-insights-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); gap:14px; margin-bottom:40px; }
//   .ai-card { background:linear-gradient(135deg,rgba(84, 32, 46,0.08),rgba(84, 32, 46,0.05)); border:1px solid rgba(84, 32, 46,0.2); border-radius:14px; padding:18px; }
//   .ai-card-title { font-family:var(--font-mono); font-size:10px; letter-spacing:3px; color:var(--aurora-1); text-transform:uppercase; margin-bottom:10px; }
//   .ai-card-text { font-size:15px; color:#45232a; line-height:1.65; font-style:italic; }
//   .reset-btn { display:block; margin:0 auto; padding:14px 40px; background:transparent; border:1px solid rgba(84, 32, 46,0.1); border-radius:50px; color:rgba(69, 35, 42,0.75); font-family:var(--font-mono); font-size:11px; letter-spacing:3px; text-transform:uppercase; cursor:pointer; transition:all 0.3s; }
//   .reset-btn:hover { border-color:var(--aurora-1); color:var(--aurora-3); box-shadow:0 0 30px rgba(84, 32, 46,0.2); }
//   .error-box { background:rgba(84, 32, 46,0.1); border:1px solid rgba(84, 32, 46,0.3); border-radius:12px; padding:14px 18px; color:#54202e; font-family:var(--font-mono); font-size:12px; letter-spacing:1px; margin-bottom:20px; text-align:center; }
//   ::-webkit-scrollbar { width:6px; }
//   ::-webkit-scrollbar-track { background:var(--void); }
//   ::-webkit-scrollbar-thumb { background:rgba(84, 32, 46,0.4); border-radius:3px; }

//   /* ── WHO LOVES MORE ── */
//   .wlm-wrap { margin-bottom: 40px; }
//   .wlm-card {
//     background: linear-gradient(135deg, rgba(84, 32, 46,0.07), rgba(84, 32, 46,0.07));
//     border: 1px solid rgba(84, 32, 46,.25);
//     border-radius: 20px;
//     padding: 28px 24px;
//     position: relative;
//     overflow: hidden;
//   }
//   .wlm-card::before {
//     content: "♥";
//     position: absolute;
//     right: 24px; top: 16px;
//     font-size: 80px;
//     color: rgba(69, 35, 42,0.75);
//     line-height: 1;
//   }
//   .wlm-disclaimer {
//     font-family: var(--font-mono);
//     font-size: 9px;
//     letter-spacing: 2px;
//     color: rgba(69, 35, 42,0.72);
//     text-transform: uppercase;
//     margin-bottom: 20px;
//     text-align: center;
//   }
//   .wlm-persons { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; }
//   @media(max-width:560px){ .wlm-persons { grid-template-columns: 1fr; } }
//   .wlm-person { text-align: center; }
//   .wlm-person-name {
//     font-family: var(--font-display);
//     font-size: 14px;
//     letter-spacing: 1px;
//     margin-bottom: 14px;
//     white-space: nowrap;
//     overflow: hidden;
//     text-overflow: ellipsis;
//   }
//   .wlm-ring-wrap {
//     width: 130px;
//     height: 130px;
//     position: relative;
//     margin: 0 auto 14px;
//   }
//   .wlm-ring-svg { width: 130px; height: 130px; transform: rotate(-90deg); position: absolute; top:0; left:0; }
//   .wlm-ring-bg { fill: none; stroke: rgba(84, 32, 46,0.05); stroke-width: 10; }
//   .wlm-ring-fg { fill: none; stroke-width: 10; stroke-linecap: round; transition: stroke-dashoffset 1.8s cubic-bezier(.4,0,.2,1); }
//   .wlm-ring-inner {
//     position: absolute; inset: 0;
//     display: flex; flex-direction: column;
//     align-items: center; justify-content: center;
//     gap: 0;
//   }
//   .wlm-pct-num {
//     font-family: var(--font-display);
//     font-size: 30px;
//     font-weight: 900;
//     line-height: 1;
//   }
//   .wlm-pct-sym { font-size: 14px; color: rgba(69, 35, 42,0.85); font-family: var(--font-mono); margin-top: 2px; }
//   .wlm-label {
//     font-family: var(--font-mono);
//     font-size: 10px;
//     letter-spacing: 2px;
//     text-transform: uppercase;
//     color: rgba(69, 35, 42,0.75);
//     margin-bottom: 6px;
//   }
//   .wlm-bar-wrap { height: 6px; background: rgba(84, 32, 46,0.2); border-radius: 3px; overflow: hidden; margin-bottom: 6px; }
//   .wlm-bar-fill { height: 100%; border-radius: 3px; transition: width 1.8s cubic-bezier(.4,0,.2,1); width: 0; }
//   .wlm-bar-fill.animate { width: var(--w, 0%); }
//   .wlm-intensity-label {
//     font-size: 12px;
//     font-style: italic;
//     color: rgba(69, 35, 42,0.8);
//     font-family: var(--font-body);
//     margin-top: 4px;
//   }
//   .wlm-vs {
//     position: relative;
//     height: 6px;
//     background: rgba(84, 32, 46,0.05);
//     border-radius: 3px;
//     overflow: hidden;
//     margin: 8px 0 20px;
//   }
//   .wlm-vs-fill1 { position: absolute; left: 0; top: 0; height: 100%; border-radius: 3px 0 0 3px; transition: width 1.8s cubic-bezier(.4,0,.2,1); }
//   .wlm-vs-fill2 { position: absolute; right: 0; top: 0; height: 100%; border-radius: 0 3px 3px 0; transition: width 1.8s cubic-bezier(.4,0,.2,1); }
//   .wlm-vs-labels { display: flex; justify-content: space-between; font-family: var(--font-mono); font-size: 10px; color: rgba(69, 35, 42,0.72); margin-bottom: 4px; }
//   .wlm-insight {
//     background: rgba(84, 32, 46,0.08);
//     border: 1px solid rgba(84, 32, 46,.18);
//     border-radius: 12px;
//     padding: 14px 16px;
//     margin-bottom: 14px;
//   }
//   .wlm-insight-lbl { font-family: var(--font-mono); font-size: 9px; letter-spacing: 2px; text-transform: uppercase; color: #54202e; margin-bottom: 6px; }
//   .wlm-insight-txt { font-size: 14px; color: rgba(69, 35, 42,1); line-height: 1.7; font-style: italic; }
//   .wlm-pattern-badge {
//     display: inline-flex;
//     align-items: center;
//     gap: 8px;
//     background: rgba(84, 32, 46,0.08);
//     border: 1px solid rgba(84, 32, 46,.25);
//     border-radius: 50px;
//     padding: 6px 16px;
//     font-family: var(--font-mono);
//     font-size: 10px;
//     letter-spacing: 2px;
//     text-transform: uppercase;
//     color: #54202e;
//     margin-bottom: 14px;
//   }
//   .wlm-confidence {
//     display: flex;
//     align-items: center;
//     gap: 10px;
//     font-family: var(--font-mono);
//     font-size: 10px;
//     color: rgba(69, 35, 42,0.72);
//     letter-spacing: 1px;
//     text-transform: uppercase;
//     margin-top: 4px;
//   }
//   .wlm-conf-bar { flex: 1; height: 3px; background: rgba(84, 32, 46,0.2); border-radius: 2px; overflow: hidden; }
//   .wlm-conf-fill { height: 100%; background: #FCEAE1; border-radius: 2px; transition: width 2s ease; width: 0; }
//   .wlm-conf-fill.animate { width: var(--w, 0%); }

// `;

// const styleEl = document.createElement("style");
// styleEl.textContent = css;
// document.head.appendChild(styleEl);

// async function fetchCompatibilityReport(p1, p2, scores) {
//   const res = await fetch("/api/compatibility/analyze", {
//     method: "POST",
//     headers: { "Content-Type": "application/json" },
//     body: JSON.stringify({ p1, p2, scores }),
//   });
//   if (!res.ok) throw new Error(`Backend error: ${res.status}`);
//   return res.json();
// }

// const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
// const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
// const YEARS = Array.from({ length: 120 }, (_, i) => new Date().getFullYear() - i);
// const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
// const MINS = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

// function getZodiac(day, month) {
//   const signs = [
//     ["Capricorn",1,19],["Aquarius",2,18],["Pisces",3,20],["Aries",4,19],
//     ["Taurus",5,20],["Gemini",6,20],["Cancer",7,22],["Leo",8,22],
//     ["Virgo",9,22],["Libra",10,22],["Scorpio",11,21],["Sagittarius",12,21],["Capricorn",12,31]
//   ];
//   for (const [s, m, d] of signs) if (month < m || (month === m && day <= d)) return s;
//   return "Capricorn";
// }

// function getLifePath(dob) {
//   const digits = dob.replace(/-/g, "").split("").map(Number);
//   let sum = digits.reduce((a, b) => a + b, 0);
//   while (sum > 9 && sum !== 11 && sum !== 22) {
//     sum = String(sum).split("").map(Number).reduce((a, b) => a + b, 0);
//   }
//   return sum;
// }

// function deriveScore(base, name1, name2, seed) {
//   const n = (name1 + name2 + seed).split("").reduce((a, c) => a + c.charCodeAt(0), 0);
//   return Math.min(99, Math.max(52, base + (n % 20) - 10));
// }

// async function searchPlaces(q) {
//   if (!q || q.length < 2) return [];
//   const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=5&addressdetails=1`;
//   const res = await fetch(url, { headers: { "Accept-Language": "en", "User-Agent": "SpiritualAIApp/1.0" } });
//   const data = await res.json();
//   return data.map(d => ({
//     display: d.display_name.split(",").slice(0, 3).join(", "),
//     city: d.address?.city || d.address?.town || d.address?.village || d.name,
//     state: d.address?.state || "",
//     country: d.address?.country || "",
//     lat: parseFloat(d.lat),
//     lon: parseFloat(d.lon),
//   }));
// }

// function Starfield() {
//   const stars = Array.from({ length: 120 }, (_, i) => ({
//     id: i, x: Math.random() * 100, y: Math.random() * 100,
//     size: Math.random() * 2.5 + 0.5,
//     d: (Math.random() * 4 + 2).toFixed(1),
//     delay: (Math.random() * 6).toFixed(2),
//     op: (Math.random() * 0.6 + 0.2).toFixed(2),
//   }));
//   return (
//     <div className="starfield">
//       {stars.map(s => (
//         <div key={s.id} className="star" style={{ left:`${s.x}%`, top:`${s.y}%`, width:s.size, height:s.size, "--d":`${s.d}s`, "--delay":`${s.delay}s`, "--op":s.op }} />
//       ))}
//     </div>
//   );
// }

// function ProgBar({ value, color }) {
//   const ref = useRef(null);
//   useEffect(() => { const el = ref.current; if (!el) return; setTimeout(() => el.classList.add("animate"), 100); }, []);
//   return (
//     <div className="prog-bar">
//       <div ref={ref} className="prog-fill" style={{ "--target-width":`${value}%`, "--bar-color":color || undefined }} />
//     </div>
//   );
// }

// function SubMetric({ label, value, color }) {
//   const ref = useRef(null);
//   useEffect(() => { const el = ref.current; if (!el) return; setTimeout(() => el.classList.add("animate"), 200); }, []);
//   return (
//     <div className="sub-metric-row">
//       <div className="sub-metric-label">{label}</div>
//       <div className="sub-metric-bar">
//         <div ref={ref} className="sub-metric-fill" style={{ "--w":`${value}%`, "--fill-c":color || "var(--aurora-3)" }} />
//       </div>
//       <div className="sub-metric-val" style={{ color: color || "var(--aurora-3)" }}>{value}%</div>
//     </div>
//   );
// }

// function ScoreCircle({ score }) {
//   const r = 80, circ = 2 * Math.PI * r;
//   const [offset, setOffset] = useState(circ);
//   useEffect(() => { setTimeout(() => setOffset(circ - (score / 100) * circ), 200); }, [score, circ]);
//   const medal = score >= 90 ? "✨ Cosmic Soulmates" : score >= 75 ? "💫 Stellar Match" : score >= 60 ? "⭐ Promising Pair" : "🌙 Growing Bond";
//   return (
//     <div className="score-circle-wrap">
//       <div className="score-circle">
//         <svg className="score-svg" viewBox="0 0 180 180">
//           <defs>
//             <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
//               <stop offset="0%" stopColor="#54202e" />
//               <stop offset="50%" stopColor="#54202e" />
//               <stop offset="100%" stopColor="#54202e" />
//             </linearGradient>
//           </defs>
//           <circle className="score-track" cx="90" cy="90" r={r} />
//           <circle className="score-fill" cx="90" cy="90" r={r} strokeDasharray={circ} strokeDashoffset={offset} style={{ transition:"stroke-dashoffset 2s cubic-bezier(0.4,0,0.2,1)" }} />
//         </svg>
//         <div className="score-inner">
//           <span className="score-num">{score}</span>
//           <span className="score-pct">%</span>
//         </div>
//       </div>
//       <div className="score-label">{medal}</div>
//       <div className="score-tag">Overall Compatibility</div>
//     </div>
//   );
// }

// function PlaceInput({ value, onChange }) {
//   const [query, setQuery] = useState(value?.display || "");
//   const [results, setResults] = useState([]);
//   const [open, setOpen] = useState(false);
//   const timer = useRef(null);
//   const handleChange = (e) => {
//     const v = e.target.value; setQuery(v); clearTimeout(timer.current);
//     if (v.length < 2) { setResults([]); return; }
//     timer.current = setTimeout(async () => { const res = await searchPlaces(v); setResults(res); setOpen(res.length > 0); }, 400);
//   };
//   const pick = (r) => { setQuery(r.display); onChange(r); setOpen(false); };
//   return (
//     <div className="place-wrap">
//       <input value={query} onChange={handleChange} onBlur={() => setTimeout(() => setOpen(false), 200)}
//         placeholder="Type city name…" style={{ width:"100%", background:"rgba(84, 32, 46,0.2)", border:"1px solid rgba(84, 32, 46,0.2)", borderRadius:10, padding:"11px 14px", color:"#45232a", fontFamily:"var(--font-body)", fontSize:16, outline:"none" }} />
//       {open && (
//         <div className="place-dropdown">
//           {results.map((r, i) => (
//             <div key={i} className="place-item" onMouseDown={() => pick(r)}>
//               {r.display}
//               <small>{r.lat?.toFixed(4)}, {r.lon?.toFixed(4)}</small>
//             </div>
//           ))}
//         </div>
//       )}
//     </div>
//   );
// }

// function PersonForm({ title, icon, grad, data, onChange }) {
//   const up = (k, v) => onChange({ ...data, [k]: v });
//   return (
//     <div className="person-card" style={{ "--grad": grad }}>
//       <div className="card-title">
//         <span className="card-icon">{icon}</span>
//         <span style={{ background:grad, WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent", backgroundClip:"text" }}>{title}</span>
//       </div>
//       <div className="field">
//         <label>Full Name *</label>
//         <input value={data.name} onChange={e => up("name", e.target.value)} placeholder="Enter full name" />
//       </div>
//       <div className="field">
//         <label>Date of Birth *</label>
//         <div className="date-row">
//           <select value={data.day} onChange={e => up("day", e.target.value)}>
//             <option value="">DD</option>
//             {DAYS.map(d => <option key={d} value={d}>{String(d).padStart(2,"0")}</option>)}
//           </select>
//           <select value={data.month} onChange={e => up("month", e.target.value)}>
//             <option value="">MM</option>
//             {MONTHS.map((m, i) => <option key={m} value={i+1}>{m}</option>)}
//           </select>
//           <select value={data.year} onChange={e => up("year", e.target.value)}>
//             <option value="">YYYY</option>
//             {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
//           </select>
//         </div>
//       </div>
//       <div className="field">
//         <label>Time of Birth (optional)</label>
//         <div className="time-row">
//           <select value={data.hour} onChange={e => up("hour", e.target.value)}>
//             <option value="">HH</option>
//             {HOURS.map(h => <option key={h} value={h}>{h}</option>)}
//           </select>
//           <select value={data.min} onChange={e => up("min", e.target.value)}>
//             <option value="">MM</option>
//             {MINS.filter((_,i) => i%5===0).map(m => <option key={m} value={m}>{m}</option>)}
//           </select>
//           <select value={data.ampm} onChange={e => up("ampm", e.target.value)}>
//             <option value="AM">AM</option>
//             <option value="PM">PM</option>
//           </select>
//         </div>
//       </div>
//       <div className="field">
//         <label>Place of Birth (optional)</label>
//         <PlaceInput value={data.place} onChange={v => up("place", v)} />
//       </div>
//     </div>
//   );
// }

// const LOADING_STEPS = [
//   "Reading Birth Charts","Mapping Planetary Positions","Aligning Cosmic Energies",
//   "Matching Soul Frequencies","Calculating Love Compatibility","Analyzing Marriage Potential",
//   "Generating Personalized Insights","Preparing Universe Report",
// ];

// function LoadingScreen() {
//   const [step, setStep] = useState(0);
//   useEffect(() => { const t = setInterval(() => setStep(s => Math.min(s+1,LOADING_STEPS.length-1)), 700); return () => clearInterval(t); }, []);
//   return (
//     <div className="loading-screen">
//       <div className="loading-cosmos">
//         <div className="orbit-ring"><div className="orbit-dot" style={{ background:"#FFF8F3" }}/></div>
//         <div className="orbit-ring"><div className="orbit-dot" style={{ background:"#FFF8F3" }}/></div>
//         <div className="orbit-ring"><div className="orbit-dot" style={{ background:"#FFF8F3" }}/></div>
//         <div className="orbit-center">💫</div>
//       </div>
//       <div className="loading-steps">
//         {LOADING_STEPS.map((s,i) => (
//           <div key={s} className={`loading-step ${i===step?"active":i<step?"done":""}`}>
//             <div className="step-dot"/><span>✨ {s}</span>
//           </div>
//         ))}
//       </div>
//     </div>
//   );
// }

// // Card hover colors config
// const CARD_HOVERS = {
//   love:     { hov:"linear-gradient(135deg,rgba(84, 32, 46,.22),rgba(84, 32, 46,.14))",  shadow:"rgba(84, 32, 46,.5)"  },
//   emo:      { hov:"linear-gradient(135deg,rgba(84, 32, 46,.24),rgba(84, 32, 46,.14))",   shadow:"rgba(84, 32, 46,.5)"  },
//   phys:     { hov:"linear-gradient(135deg,rgba(255,107,53,.24),rgba(84, 32, 46,.16))",  shadow:"rgba(84, 32, 46,.5)"  },
//   fri:      { hov:"linear-gradient(135deg,rgba(84, 32, 46,.22),rgba(84, 32, 46,.14))",   shadow:"rgba(84, 32, 46,.45)"  },
//   mar:      { hov:"linear-gradient(135deg,rgba(84, 32, 46,.22),rgba(84, 32, 46,.16))",  shadow:"rgba(84, 32, 46,.45)" },
//   fin:      { hov:"linear-gradient(135deg,rgba(46,204,113,.22),rgba(84, 32, 46,.14))",  shadow:"rgba(185, 111, 88,.45)" },
//   fam:      { hov:"linear-gradient(135deg,rgba(230,126,34,.22),rgba(84, 32, 46,.14))",  shadow:"rgba(185, 111, 88,.45)" },
//   fam2:     { hov:"linear-gradient(135deg,rgba(84, 32, 46,.2),rgba(84, 32, 46,.14))",   shadow:"rgba(84, 32, 46,.4)"  },
//   spi:      { hov:"linear-gradient(135deg,rgba(84, 32, 46,.24),rgba(84, 32, 46,.2))",    shadow:"rgba(84, 32, 46,.55)" },
// };

// function CC({ type, children }) {
//   const h = CARD_HOVERS[type] || CARD_HOVERS.love;
//   return <div className="compat-card" style={{"--hov":h.hov,"--hov-shadow":h.shadow}}>{children}</div>;
// }

// // ── WHO LOVES MORE — deterministic from compatibility factors ────────────────
// function computeWhoLovesMore(p1, p2, scores) {
//   // Factors that indicate emotional investment
//   const s = scores;

//   // P1 investment signals: emotional score relative to love, high friendship
//   // P2 investment signals: spiritual alignment, physical
//   const p1Base =
//     (s.emotional * 0.35) +
//     (s.love * 0.25) +
//     (s.friendship * 0.2) +
//     (s.marriage * 0.2);

//   const p2Base =
//     (s.spiritual * 0.35) +
//     (s.physical * 0.25) +
//     (s.family * 0.2) +
//     (s.financial * 0.2);

//   // Name-derived tiebreaker (deterministic)
//   const n1 = p1.name.split("").reduce((a,c)=>a+c.charCodeAt(0),0);
//   const n2 = p2.name.split("").reduce((a,c)=>a+c.charCodeAt(0),0);
//   const nameBias = ((n1 - n2) % 15); // -14 to +14 range

//   const raw1 = p1Base + nameBias;
//   const raw2 = p2Base - nameBias;
//   const total = raw1 + raw2;
//   let pct1 = Math.round((raw1 / total) * 100);
//   let pct2 = 100 - pct1;

//   // Clamp to 15-85 range (avoid extremes)
//   pct1 = Math.min(85, Math.max(15, pct1));
//   pct2 = 100 - pct1;

//   // Determine pattern label
//   const diff = Math.abs(pct1 - pct2);
//   const pattern =
//     diff <= 4  ? "Balanced Love" :
//     diff <= 12 ? "Slightly More Invested" :
//     diff <= 22 ? "Noticeably More Invested" :
//     diff <= 35 ? "Deeply Invested" :
//                  "One-Sided Attraction";

//   const patternEmoji =
//     diff <= 4  ? "⚖️" :
//     diff <= 12 ? "💛" :
//     diff <= 22 ? "💕" :
//     diff <= 35 ? "💗" : "❤️‍🔥";

//   // Confidence: higher when signals are clear (big diff = more confident)
//   const confidence = Math.min(95, 55 + diff * 1.2);

//   // Who loves more
//   const moreInvested = pct1 >= pct2 ? p1.name : p2.name;
//   const lessInvested = pct1 >= pct2 ? p2.name : p1.name;
//   const morePct = Math.max(pct1, pct2);
//   const lessPct = Math.min(pct1, pct2);

//   // Insight text
//   const insightMap = [
//     { max: 4,  text: `${p1.name} and ${p2.name} share a beautifully balanced emotional investment. Both are equally committed, creating a foundation of mutual love and stability. This rare equilibrium is one of the strongest indicators of lasting partnership.` },
//     { max: 12, text: `${moreInvested} tends to be slightly more emotionally expressive and invests just a little more in the relationship. ${lessInvested} is deeply caring too — the difference is subtle and reflects complementary love styles rather than imbalance.` },
//     { max: 22, text: `${moreInvested} is noticeably more emotionally invested at this stage, often being the initiator and emotional anchor. ${lessInvested} shows love through actions and loyalty rather than emotional expression. This dynamic can work beautifully when both understand each other's style.` },
//     { max: 35, text: `${moreInvested} carries significantly more of the emotional weight in this relationship. Their deep feelings drive the connection forward. ${lessInvested} values the relationship but expresses it differently — understanding this difference is key to harmony.` },
//     { max: 100, text: `The emotional intensity is strongly skewed toward ${moreInvested}. This doesn't mean ${lessInvested} doesn't care — it reflects a deeply different emotional expression style. Open communication about love languages could transform this dynamic significantly.` },
//   ];
//   const insight = insightMap.find(i => diff <= i.max)?.text || insightMap[insightMap.length-1].text;

//   // Intensity labels
//   const intensity = (pct) =>
//     pct >= 75 ? "Deeply Devoted" :
//     pct >= 62 ? "Strongly Invested" :
//     pct >= 52 ? "Warmly Engaged" :
//     pct >= 42 ? "Steadily Present" :
//                 "Quietly Caring";

//   return { pct1, pct2, pattern, patternEmoji, confidence: Math.round(confidence), moreInvested, morePct, lessInvested, lessPct, insight, intensity1: intensity(pct1), intensity2: intensity(pct2) };
// }

// function WhoLovesMore({ p1, p2, scores }) {
//   const wlm = computeWhoLovesMore(p1, p2, scores);
//   const r = 52, circ = 2 * Math.PI * r;
//   const offset1 = circ - (wlm.pct1 / 100) * circ;
//   const offset2 = circ - (wlm.pct2 / 100) * circ;

//   const ref1 = useRef(null), ref2 = useRef(null);
//   const refBar1 = useRef(null), refBar2 = useRef(null);
//   const refConf = useRef(null);

//   useEffect(() => {
//     const timer = setTimeout(() => {
//       ref1.current?.style && (ref1.current.style.strokeDashoffset = offset1);
//       ref2.current?.style && (ref2.current.style.strokeDashoffset = offset2);
//       refBar1.current?.classList.add("animate");
//       refBar2.current?.classList.add("animate");
//       refConf.current?.classList.add("animate");
//     }, 300);
//     return () => clearTimeout(timer);
//   }, []);

//   const c1 = "#54202e", c2 = "#54202e";

//   return (
//     <div className="wlm-wrap">
//       <div className="wlm-card">
//         <div className="wlm-disclaimer">✦ AI-Generated Relationship Analysis — For Entertainment & Insight Only ✦</div>

//         <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:18,flexWrap:"wrap"}}>
//           <div className="wlm-pattern-badge">{wlm.patternEmoji} {wlm.pattern}</div>
//         </div>

//         {/* Two rings side by side */}
//         <div className="wlm-persons">
//           {[
//             {name:p1.name, pct:wlm.pct1, color:c1, offset:offset1, ref:ref1, barRef:refBar1, intensity:wlm.intensity1},
//             {name:p2.name, pct:wlm.pct2, color:c2, offset:offset2, ref:ref2, barRef:refBar2, intensity:wlm.intensity2},
//           ].map((person, i) => (
//             <div key={i} className="wlm-person">
//               <div className="wlm-person-name" style={{color:person.color}}>{person.name}</div>
//               <div className="wlm-ring-wrap">
//                 <svg className="wlm-ring-svg" viewBox="0 0 120 120">
//                   <circle className="wlm-ring-bg" cx="60" cy="60" r={r}/>
//                   <circle ref={person.ref} className="wlm-ring-fg" cx="60" cy="60" r={r}
//                     stroke={person.color} strokeDasharray={circ}
//                     strokeDashoffset={circ}
//                     style={{transition:"stroke-dashoffset 1.8s cubic-bezier(.4,0,.2,1)"}}/>
//                 </svg>
//                 <div className="wlm-ring-inner">
//                   <span className="wlm-pct-num" style={{color:person.color}}>{person.pct}</span>
//                   <span className="wlm-pct-sym">%</span>
//                 </div>
//               </div>
//               <div className="wlm-label">Love Intensity</div>
//               <div className="wlm-bar-wrap">
//                 <div ref={person.barRef} className="wlm-bar-fill"
//                   style={{"--w":`${person.pct}%`, background:person.color}}/>
//               </div>
//               <div className="wlm-intensity-label">{person.intensity}</div>
//             </div>
//           ))}
//         </div>

//         {/* VS bar */}
//         <div className="wlm-vs-labels">
//           <span style={{color:c1}}>{p1.name}</span>
//           <span style={{color:"rgba(69, 35, 42,0.72)"}}>vs</span>
//           <span style={{color:c2}}>{p2.name}</span>
//         </div>
//         <div className="wlm-vs">
//           <div className="wlm-vs-fill1" style={{width:`${wlm.pct1}%`, background:`linear-gradient(to right,${c1},#FFF8F3)`}}/>
//           <div className="wlm-vs-fill2" style={{width:`${wlm.pct2}%`, background:`linear-gradient(to left,${c2},#FFF8F3)`}}/>
//         </div>
//         <div style={{display:"flex",justifyContent:"space-between",fontFamily:"var(--font-mono)",fontSize:11,color:"#45232a",marginBottom:20}}>
//           <span style={{color:c1}}>{wlm.pct1}%</span>
//           <span style={{color:c2}}>{wlm.pct2}%</span>
//         </div>

//         {/* Insight */}
//         <div className="wlm-insight">
//           <div className="wlm-insight-lbl">💬 Relationship Dynamics Insight</div>
//           <div className="wlm-insight-txt">{wlm.insight}</div>
//         </div>

//         {/* Summary message */}
//         <div style={{fontSize:14,color:"rgba(69, 35, 42,1)",lineHeight:1.7,fontStyle:"italic",marginBottom:16,textAlign:"center"}}>
//           Based on the relationship dynamics, <strong style={{color:wlm.moreInvested===p1.name?c1:c2}}>{wlm.moreInvested}</strong> appears to be {wlm.pattern === "Balanced Love" ? "equally" : "more"} emotionally invested{wlm.pattern !== "Balanced Love" ? ` at ${wlm.morePct}%` : ""}.
//         </div>

//         {/* Confidence score */}
//         <div className="wlm-confidence">
//           <span>Analysis Confidence</span>
//           <div className="wlm-conf-bar">
//             <div ref={refConf} className="wlm-conf-fill" style={{"--w":`${wlm.confidence}%`}}/>
//           </div>
//           <span style={{color:"#54202e",minWidth:32}}>{wlm.confidence}%</span>
//         </div>
//       </div>
//     </div>
//   );
// }


// function Results({ p1, p2, report, onReset }) {
//   const s = report.scores;
//   const PLANETS = [
//     { symbol:"☀️", name:"Sun",     score:deriveScore(s.overall,   p1.name,p2.name,"sun")   },
//     { symbol:"🌙", name:"Moon",    score:deriveScore(s.emotional, p1.name,p2.name,"moon")  },
//     { symbol:"⬆️", name:"Rising",  score:deriveScore(s.love,      p1.name,p2.name,"rise")  },
//     { symbol:"♀️", name:"Venus",   score:deriveScore(s.love,      p1.name,p2.name,"venus") },
//     { symbol:"♂️", name:"Mars",    score:deriveScore(s.physical,  p1.name,p2.name,"mars")  },
//     { symbol:"☿",  name:"Mercury", score:deriveScore(s.emotional, p1.name,p2.name,"merc")  },
//     { symbol:"♃",  name:"Jupiter", score:deriveScore(s.spiritual, p1.name,p2.name,"jup")   },
//     { symbol:"♄",  name:"Saturn",  score:deriveScore(s.marriage,  p1.name,p2.name,"sat")   },
//   ];
//   const TL = [
//     { phase:"First Attraction",   desc:report.timeline?.attraction,  c:"#54202e" },
//     { phase:"Connection Phase",   desc:report.timeline?.connection,   c:"#54202e" },
//     { phase:"Relationship Growth",desc:report.timeline?.growth,       c:"#54202e" },
//     { phase:"Commitment Phase",   desc:report.timeline?.commitment,   c:"#54202e" },
//     { phase:"Marriage Potential", desc:report.timeline?.marriage,     c:"#54202e" },
//     { phase:"Long-Term Stability",desc:report.timeline?.stability,    c:"#54202e" },
//   ];
//   return (
//     <div className="results">
//       {/* Couple names — BIG and VISIBLE */}
//       <div className="couple-header">
//         <span className="couple-names">{p1.name} ✦ {p2.name}</span>
//         <span className="couple-sub">Universe Compatibility Analysis · {p1.zodiac} & {p2.zodiac}</span>
//       </div>

//       <div className="score-hero"><ScoreCircle score={s.overall}/></div>

//       <div className="section-head">💞 Who Loves More?</div>
//       <WhoLovesMore p1={p1} p2={p2} scores={s}/>


//       <div className="section-head">❤️ Love Compatibility</div>
//       <div className="cards-grid">
//         <CC type="love">
//           <div className="card-head"><span className="card-emoji">💕</span><span className="card-name">Love Score</span><span className="card-score-num">{s.love}%</span></div>
//           <ProgBar value={s.love} color="linear-gradient(to right,#54202e,#54202e)"/>
//           <div className="sub-metrics" style={{marginTop:12}}>
//             <SubMetric label="Emotional Bond"     value={deriveScore(s.love,p1.name,p2.name,"bond")}  color="#54202e"/>
//             <SubMetric label="Romantic Spark"     value={deriveScore(s.love,p1.name,p2.name,"spark")} color="#54202e"/>
//             <SubMetric label="Soulmate Potential" value={deriveScore(s.love,p1.name,p2.name,"soul")}  color="#54202e"/>
//           </div>
//           {report.loveInsight && <div className="insight-box"><div className="insight-label">AI Insight</div>{report.loveInsight}</div>}
//         </CC>
//         <CC type="emo">
//           <div className="card-head"><span className="card-emoji">🧠</span><span className="card-name">Emotional Compatibility</span><span className="card-score-num">{s.emotional}%</span></div>
//           <ProgBar value={s.emotional} color="linear-gradient(to right,#54202e,#54202e)"/>
//           <div className="sub-metrics" style={{marginTop:12}}>
//             <SubMetric label="Understanding" value={deriveScore(s.emotional,p1.name,p2.name,"und")}   color="#54202e"/>
//             <SubMetric label="Trust"         value={deriveScore(s.emotional,p1.name,p2.name,"trust")} color="#54202e"/>
//             <SubMetric label="Communication" value={deriveScore(s.emotional,p1.name,p2.name,"comm")}  color="#54202e"/>
//             <SubMetric label="Loyalty"       value={deriveScore(s.emotional,p1.name,p2.name,"loyal")} color="#54202e"/>
//           </div>
//         </CC>
//         <CC type="phys">
//           <div className="card-head"><span className="card-emoji">🔥</span><span className="card-name">Physical Attraction</span><span className="card-score-num">{s.physical}%</span></div>
//           <ProgBar value={s.physical} color="linear-gradient(to right,#ff6b35,#54202e)"/>
//           <div className="sub-metrics" style={{marginTop:12}}>
//             <SubMetric label="Chemistry"       value={deriveScore(s.physical,p1.name,p2.name,"chem")} color="#ff6b35"/>
//             <SubMetric label="Passion Index"   value={deriveScore(s.physical,p1.name,p2.name,"pass")} color="#54202e"/>
//             <SubMetric label="Attraction Score"value={deriveScore(s.physical,p1.name,p2.name,"attr")} color="#54202e"/>
//           </div>
//         </CC>
//       </div>

//       <div className="section-head">🤝 Friendship & Commitment</div>
//       <div className="cards-grid">
//         <CC type="fri">
//           <div className="card-head"><span className="card-emoji">🤝</span><span className="card-name">Friendship Score</span><span className="card-score-num">{s.friendship}%</span></div>
//           <ProgBar value={s.friendship} color="linear-gradient(to right,#54202e,#54202e)"/>
//           <div className="sub-metrics" style={{marginTop:12}}>
//             <SubMetric label="Support Level"  value={deriveScore(s.friendship,p1.name,p2.name,"sup")}  color="#54202e"/>
//             <SubMetric label="Long-Term Bond" value={deriveScore(s.friendship,p1.name,p2.name,"ltb")}  color="#54202e"/>
//             <SubMetric label="Teamwork"       value={deriveScore(s.friendship,p1.name,p2.name,"team")} color="#54202e"/>
//           </div>
//         </CC>
//         <CC type="mar">
//           <div className="card-head"><span className="card-emoji">💍</span><span className="card-name">Marriage Potential</span><span className="card-score-num">{s.marriage}%</span></div>
//           <ProgBar value={s.marriage} color="linear-gradient(to right,#54202e,#54202e)"/>
//           <div className="sub-metrics" style={{marginTop:12}}>
//             <SubMetric label="Marriage Readiness" value={deriveScore(s.marriage,p1.name,p2.name,"mrd")}  color="#54202e"/>
//             <SubMetric label="Commitment Score"   value={deriveScore(s.marriage,p1.name,p2.name,"com")}  color="#54202e"/>
//             <SubMetric label="Stability"          value={deriveScore(s.marriage,p1.name,p2.name,"stab")} color="#54202e"/>
//           </div>
//           {report.marriageWindow && <div className="insight-box"><div className="insight-label">Most Favorable Period</div>{report.marriageWindow}</div>}
//         </CC>
//         <CC type="fin">
//           <div className="card-head"><span className="card-emoji">💰</span><span className="card-name">Financial Compatibility</span><span className="card-score-num">{s.financial}%</span></div>
//           <ProgBar value={s.financial} color="linear-gradient(to right,#2ecc71,#54202e)"/>
//           <div className="sub-metrics" style={{marginTop:12}}>
//             <SubMetric label="Wealth Building"  value={deriveScore(s.financial,p1.name,p2.name,"wb")} color="#2ecc71"/>
//             <SubMetric label="Money Management" value={deriveScore(s.financial,p1.name,p2.name,"mm")} color="#54202e"/>
//             <SubMetric label="Spending Style"   value={deriveScore(s.financial,p1.name,p2.name,"sp")} color="#54202e"/>
//           </div>
//         </CC>
//       </div>

//       <div className="section-head">🏠 Family & Spiritual</div>
//       <div className="cards-grid">
//         <CC type="fam">
//           <div className="card-head"><span className="card-emoji">🏠</span><span className="card-name">Family Harmony</span><span className="card-score-num">{s.family}%</span></div>
//           <ProgBar value={s.family} color="linear-gradient(to right,#e67e22,#54202e)"/>
//           <div className="sub-metrics" style={{marginTop:12}}>
//             <SubMetric label="Domestic Harmony"  value={deriveScore(s.family,p1.name,p2.name,"dh")} color="#e67e22"/>
//             <SubMetric label="Family Acceptance" value={deriveScore(s.family,p1.name,p2.name,"fa")} color="#54202e"/>
//             <SubMetric label="Parenting Energy"  value={deriveScore(s.family,p1.name,p2.name,"pe")} color="#54202e"/>
//           </div>
//         </CC>
//         <CC type="fam2">
//           <div className="card-head"><span className="card-emoji">👶</span><span className="card-name">Future Family Energy</span><span className="card-score-num">{deriveScore(s.family,p1.name,p2.name,"ffe")}%</span></div>
//           <ProgBar value={deriveScore(s.family,p1.name,p2.name,"ffe")} color="linear-gradient(to right,#54202e,#54202e)"/>
//           <div className="sub-metrics" style={{marginTop:12}}>
//             <SubMetric label="Family Growth"      value={deriveScore(s.family,p1.name,p2.name,"fg")} color="#54202e"/>
//             <SubMetric label="Nurturing Potential"value={deriveScore(s.family,p1.name,p2.name,"np")} color="#54202e"/>
//             <SubMetric label="Child Compatibility"value={deriveScore(s.family,p1.name,p2.name,"cc")} color="#54202e"/>
//           </div>
//           <div className="insight-box" style={{fontSize:13}}><div className="insight-label">Note</div>These are astrology-based compatibility indicators, not guarantees of future outcomes.</div>
//         </CC>
//         <CC type="spi">
//           <div className="card-head"><span className="card-emoji">🌙</span><span className="card-name">Spiritual Connection</span><span className="card-score-num">{s.spiritual}%</span></div>
//           <ProgBar value={s.spiritual} color="linear-gradient(to right,#54202e,#54202e)"/>
//           <div className="sub-metrics" style={{marginTop:12}}>
//             <SubMetric label="Karma Connection"    value={deriveScore(s.spiritual,p1.name,p2.name,"karma")} color="#54202e"/>
//             <SubMetric label="Soul Bond"            value={deriveScore(s.spiritual,p1.name,p2.name,"soul2")} color="#54202e"/>
//             <SubMetric label="Past Life Indicators" value={deriveScore(s.spiritual,p1.name,p2.name,"past")}  color="#54202e"/>
//             <SubMetric label="Destiny Connection"   value={deriveScore(s.spiritual,p1.name,p2.name,"dest")}  color="#54202e"/>
//           </div>
//         </CC>
//       </div>

//       <div className="section-head">🪐 Planetary Analysis</div>
//       <div className="planet-row">
//         {PLANETS.map(pl => (
//           <div key={pl.name} className="planet-item">
//             <div className="planet-symbol">{pl.symbol}</div>
//             <div className="planet-name">{pl.name}</div>
//             <div className="planet-score">{pl.score}%</div>
//           </div>
//         ))}
//       </div>

//       <div className="section-head">📅 Relationship Timeline</div>
//       <div className="timeline">
//         {TL.map((t,i) => (
//           <div key={i} className="tl-item">
//             <div className="tl-dot" style={{"--dot-c":t.c}}/>
//             <div className="tl-phase" style={{color:t.c}}>{t.phase}</div>
//             <div className="tl-desc">{t.desc || "Cosmic energies align for this phase of your journey."}</div>
//           </div>
//         ))}
//       </div>

//       <div className="section-head">🚩 Compatibility Indicators</div>
//       <div className="flags-grid">
//         <div className="flags-col">
//           <div className="flags-col-title" style={{color:"#2F6B3A"}}>✅ Green Flags</div>
//           {(report.greenFlags||[]).map((f,i) => <div key={i} className="flag-item"><span className="flag-icon">✅</span>{f}</div>)}
//         </div>
//         <div className="flags-col">
//           <div className="flags-col-title" style={{color:"#54202e"}}>⚠️ Areas to Navigate</div>
//           {(report.redFlags||[]).map((f,i) => <div key={i} className="flag-item"><span className="flag-icon">⚠️</span>{f}</div>)}
//         </div>
//       </div>

//       <div className="section-head">🤖 AI Relationship Insights</div>
//       <div className="ai-insights-grid">
//         {(report.aiInsights||[]).map((ins,i) => (
//           <div key={i} className="ai-card">
//             <div className="ai-card-title">{ins.title}</div>
//             <div className="ai-card-text">{ins.text}</div>
//           </div>
//         ))}
//       </div>

//       <button className="reset-btn" onClick={onReset}>✦ New Reading</button>
//     </div>
//   );
// }

// const empty = () => ({ name:"", day:"", month:"", year:"", hour:"", min:"", ampm:"AM", place:null });

// export default function App() {
//   const [p1,setP1] = useState(empty());
//   const [p2,setP2] = useState(empty());
//   const [phase,setPhase] = useState("form");
//   const [report,setReport] = useState(null);
//   const [error,setError] = useState("");

//   // Back button returns to form from loading/results phases
//   useBackOverride(
//     phase !== "form" ? () => { setPhase("form"); setReport(null); setError(""); } : null,
//     [phase],
//   );

//   const compute = useCallback(async () => {
//     setError("");
//     if (!p1.name||!p2.name||!p1.day||!p1.month||!p1.year||!p2.day||!p2.month||!p2.year) {
//       setError("Please fill in the required fields (Name & Date of Birth) for both persons."); return;
//     }
//     setPhase("loading");
//     const z1=getZodiac(+p1.day,+p1.month), z2=getZodiac(+p2.day,+p2.month);
//     const dob1=`${p1.year}-${String(p1.month).padStart(2,"0")}-${String(p1.day).padStart(2,"0")}`;
//     const dob2=`${p2.year}-${String(p2.month).padStart(2,"0")}-${String(p2.day).padStart(2,"0")}`;
//     const lp1=getLifePath(dob1), lp2=getLifePath(dob2);
//     const seed=p1.name+p2.name+dob1+dob2;
//     const hash=seed.split("").reduce((a,c)=>(a*31+c.charCodeAt(0))&0xffff,0);
//     const base=60+(hash%35);
//     const scores={
//       overall:Math.min(99,base+5), love:deriveScore(base,p1.name,p2.name,"love"),
//       emotional:deriveScore(base,p1.name,p2.name,"emo"), physical:deriveScore(base,p1.name,p2.name,"phys"),
//       friendship:deriveScore(base,p1.name,p2.name,"fri"), marriage:deriveScore(base,p1.name,p2.name,"mar"),
//       financial:deriveScore(base,p1.name,p2.name,"fin"), family:deriveScore(base,p1.name,p2.name,"fam"),
//       spiritual:deriveScore(base,p1.name,p2.name,"spi"),
//     };
//     let aiData=null;
//     try { aiData=await fetchCompatibilityReport({name:p1.name,dob:dob1,zodiac:z1,lifePath:lp1,place:p1.place?.city},{name:p2.name,dob:dob2,zodiac:z2,lifePath:lp2,place:p2.place?.city},scores); }
//     catch(e) { console.warn("AI backend error:",e); }
//     const fallback={
//       loveInsight:`${p1.name} and ${p2.name} share a profound emotional resonance rooted in their ${z1}–${z2} cosmic alignment. Their life path numbers ${lp1} and ${lp2} create a complementary energetic balance.`,
//       marriageWindow:`${2027+(hash%5)} – ${2029+(hash%5)}`,
//       greenFlags:["Strong emotional connection and mutual understanding","Complementary zodiac energies create natural harmony","Shared life path resonance supports long-term growth","Deep spiritual alignment and karmic connection","High marriage potential with stable long-term outlook"],
//       redFlags:["Occasional communication style differences to navigate","Financial planning approaches may need alignment","Personal space and independence balance requires attention"],
//       timeline:{attraction:"Initial cosmic attraction is powerful and immediate, drawing these souls together.",connection:"Emotional bonds deepen as shared values and dreams align beautifully.",growth:"The relationship blossoms through mutual support and spiritual growth.",commitment:"A natural progression toward deeper commitment feels destined.",marriage:`Marriage energy peaks around ${2027+(hash%5)}, supported by favorable planetary alignments.`,stability:"Long-term cosmic compatibility ensures enduring happiness and harmony."},
//       aiInsights:[
//         {title:"Relationship Strengths",text:`${p1.name} and ${p2.name} possess remarkable compatibility rooted in their ${z1} and ${z2} synergy. Their combined life path numbers ${lp1} and ${lp2} create a relationship that balances ambition with emotional depth.`},
//         {title:"Communication Style",text:"Your communication is naturally intuitive, often understanding each other without words. Building clear channels for expressing needs will transform this connection from good to extraordinary."},
//         {title:"Love Languages",text:`${p1.name} expresses love through thoughtful gestures and quality time, while ${p2.name}'s love language centers around words of affirmation and deep emotional sharing.`},
//         {title:"Growth Opportunities",text:"Together you inspire each other's highest potential. Embrace your differences as cosmic teachers rather than obstacles, and watch your relationship evolve beautifully."},
//         {title:"Conflict Resolution",text:"When tensions arise, return to your core emotional connection. Both partners benefit from taking reflective pauses before discussing sensitive topics, honoring each other's processing styles."},
//         {title:"Long-Term Vision",text:"The stars indicate a relationship built for the long journey. Your combined energies create a stable, loving foundation that grows stronger with each passing year."},
//       ],
//     };
//     await new Promise(r=>setTimeout(r,5600));
//     setP1(prev=>({...prev,zodiac:z1,lifePath:lp1}));
//     setP2(prev=>({...prev,zodiac:z2,lifePath:lp2}));
//     setReport({scores,...(aiData||fallback)});
//     setPhase("results");
//   },[p1,p2]);

//   return (
//     <div className="universe-app">
//       <Starfield/>
//       <div className="nebula-blob" style={{width:600,height:600,top:"-200px",left:"-200px",background:"radial-gradient(circle,rgba(84, 32, 46,0.08),transparent 70%)",animationDuration:"18s"}}/>
//       <div className="nebula-blob" style={{width:500,height:500,bottom:"10%",right:"-150px",background:"radial-gradient(circle,rgba(84, 32, 46,0.08),transparent 70%)",animationDuration:"22s",animationDelay:"3s"}}/>
//       <div className="nebula-blob" style={{width:400,height:400,top:"40%",left:"30%",background:"radial-gradient(circle,rgba(84, 32, 46,0.07),transparent 70%)",animationDuration:"25s",animationDelay:"6s"}}/>
//       {phase==="loading" && <LoadingScreen/>}
//       <div className="content" style={{display:phase==="loading"?"none":"block"}}>
//         {phase==="form" && (
//           <>
//             <div className="header">
//               <div className="header-tag">✦ Universe Relationship Analyzer ✦</div>
//               <h1>Cosmic Compatibility<br/>Oracle</h1>
//               <p>Let the universe reveal the truth of your connection</p>
//             </div>
//             <div className="form-container">
//               {error && <div className="error-box">⚠ {error}</div>}
//               <div className="persons-grid">
//                 <PersonForm title="The Divine Masculine" icon="♂" grad="linear-gradient(135deg,#54202e,#54202e)" data={p1} onChange={setP1}/>
//                 <PersonForm title="The Divine Feminine"  icon="♀" grad="linear-gradient(135deg,#54202e,#54202e)" data={p2} onChange={setP2}/>
//               </div>
//               <button className="submit-btn" onClick={compute}>✦ Reveal Cosmic Compatibility ✦</button>
//             </div>
//           </>
//         )}
//         {phase==="results" && report && (
//           <Results p1={p1} p2={p2} report={report} onReset={()=>{setPhase("form");setReport(null);setP1(empty());setP2(empty());}}/>
//         )}
//       </div>
//     </div>
//   );
// }



//komal nsp
import { useState, useEffect, useRef, useCallback, type CSSProperties } from "react";
import { FEATURES } from "@/data/featureCatalog";
import { useFeatureTitle } from "@/hooks/useFeatureTitle";
import AskDivyaSection from "@/features/guru/AskDivyaSection";
import { Link } from "react-router-dom";
import FullScreenLoader from "@/components/Loader/FullScreenLoader";
import { useBackOverride } from "../context/NavigationContext";
import { User, CalendarDays, Clock, MapPin, Sparkles, ShieldCheck, RefreshCw } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { useGlossary } from "@/i18n/glossary";
import { zodiacSigns, useZodiacText } from "@/data/zodiacData";
import CompatibilityEducation from "@/components/CompatibilityEducation";
import { authedFetch, requireSignIn, SignInRequiredError } from "@/lib/authedFetch";
import { cleanNameInput, isValidName, isValidTime, NAME_FORMAT_MESSAGE } from "@/lib/inputRules";
import { AdvancedDetails } from "@/components/astrology/SimpleReading";
import { AUTH_API_BASE_URL } from "@/lib/authClient";
import GunaMilanPanel from "@/features/kundali/GunaMilanPanel";
import { usePrefill } from "@/features/profile/usePrefill";
import { toPlaceResult } from "@/features/profile/profile";
import LocationPicker from "@/features/ratna/LocationPicker";
import type { PlaceResult } from "@/features/ratna/types";

const css = `
  :root {
    --void: #FCEAE1;
    --deep: #FFF8F3;
    --nebula: #0d0520;
    --aurora-1: #54202e;
    --aurora-2: #B96F58;
    --aurora-3: #722E40;
    --gold: #54202e;
    --stardust: rgba(84, 32, 46,0.05);
    --glass: rgba(84, 32, 46,0.05);
    --glass-border: rgba(84, 32, 46,0.2);
    --font-display: Cinzel, Georgia, serif;
    --font-body: 'DM Sans', system-ui, sans-serif;
    --font-mono: 'DM Sans', system-ui, sans-serif;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  .universe-app {
    min-height: 100vh; background: var(--void); color: #45232a;
    font-family: var(--font-body); font-size: 18px; overflow-x: hidden; position: relative;
  }
  .starfield { position: fixed; inset: 0; pointer-events: none; z-index: 0; overflow: hidden; }
  .star { position: absolute; border-radius: 50%; background: rgba(84, 32, 46,0.25); animation: twinkle var(--d,3s) ease-in-out infinite; animation-delay: var(--delay,0s); opacity: var(--op,0.6); }
  @keyframes twinkle { 0%,100%{opacity:var(--op,0.6);transform:scale(1);}50%{opacity:0.1;transform:scale(0.5);} }
  .nebula-blob { position: fixed; border-radius: 50%; filter: blur(80px); pointer-events: none; z-index: 0; animation: drift 20s ease-in-out infinite alternate; }
  @keyframes drift { from{transform:translate(0,0) scale(1);}to{transform:translate(40px,30px) scale(1.1);} }
  .content { position: relative; z-index: 1; }
  .header { text-align: center; padding: 60px 20px 40px; }
  .header-tag { font-family: var(--font-mono); font-size: 11px; letter-spacing: 6px; color: var(--aurora-3); text-transform: uppercase; margin-bottom: 16px; opacity: 0.8; }
  .header h1 { font-family: var(--font-display); font-size: clamp(22px,4vw,44px); font-weight: 900; background: linear-gradient(135deg,var(--gold) 0%,var(--aurora-2) 40%,var(--aurora-1) 80%,var(--aurora-3) 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; line-height: 1.2; margin-bottom: 12px; }
  .header p { color: #45232a; font-size: 17px; font-style: italic; letter-spacing: 0.5px; }
  .form-container { max-width: 900px; margin: 0 auto; padding: 0 20px 60px; }
  .persons-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 32px; }
  @media(max-width:680px){.persons-grid{grid-template-columns:1fr;}}
  .person-card { background: var(--glass); border: 1px solid var(--glass-border); border-radius: 20px; padding: 28px 24px; backdrop-filter: blur(16px); position: relative; overflow: hidden; transition: border-color 0.3s, box-shadow 0.3s; }
  .person-card::before { content:''; position:absolute; inset:0; background:var(--grad); opacity:0.04; pointer-events:none; }
  .person-card:hover { border-color: rgba(84, 32, 46,0.3); box-shadow: 0 0 40px rgba(84, 32, 46,0.15); }
  .card-title { font-family: var(--font-display); font-size: 13px; letter-spacing: 2px; margin-bottom: 20px; display: flex; align-items: center; gap: 10px; }
  .card-icon { font-size: 20px; }
  .field { margin-bottom: 16px; }
  .field label { font-family: var(--font-mono); font-size: 10px; letter-spacing: 3px; color: rgba(69, 35, 42,1); text-transform: uppercase; display: block; margin-bottom: 6px; }
  .field input,.field select { width:100%; background:rgba(84, 32, 46,0.05); border:1px solid rgba(84, 32, 46,0.05); border-radius:10px; padding:11px 14px; color:#45232a; font-family:var(--font-body); font-size:16px; outline:none; transition:border 0.3s,box-shadow 0.3s; -webkit-appearance:none; }
  .field input:focus,.field select:focus { border-color:var(--aurora-1); box-shadow:0 0 0 3px rgba(84, 32, 46,0.15); }
  .field input::placeholder { color:rgba(69, 35, 42,0.75); }
  .field select option { background:#FFF8F3; }
  .date-row { display:grid; grid-template-columns:2fr 2fr 3fr; gap:8px; }
  .time-row { display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; }
  .place-wrap { position:relative; }
  .place-dropdown { position:absolute; top:calc(100% + 6px); left:0; right:0; background:#FFF8F3; border:1px solid rgba(84, 32, 46,0.4); border-radius:10px; z-index:100; overflow:hidden; box-shadow:0 20px 60px rgba(84, 32, 46,0.2); }
  .place-item { padding:10px 14px; cursor:pointer; font-size:15px; color:#45232a; transition:background 0.2s; border-bottom:1px solid rgba(84, 32, 46,0.05); }
  .place-item:hover { background:rgba(84, 32, 46,0.2); }
  .place-item small { display:block; font-size:12px; color:#45232a; margin-top:2px; font-family:var(--font-mono); }
  .submit-btn { display:block; width:100%; max-width:400px; margin:0 auto; padding:18px 40px; background:linear-gradient(135deg,var(--aurora-1),var(--aurora-2)); border:none; border-radius:50px; color:#FCEAE1; font-family:var(--font-display); font-size:14px; letter-spacing:2px; cursor:pointer; position:relative; overflow:hidden; transition:transform 0.2s,box-shadow 0.3s; text-transform:uppercase; }
  .submit-btn:hover { transform:translateY(-2px); box-shadow:0 20px 60px rgba(84, 32, 46,0.4); }
  .submit-btn:active { transform:translateY(0); }
  .submit-btn:disabled { opacity:0.5; cursor:not-allowed; transform:none; }
  .loading-screen { position:fixed; inset:0; background:#FCEAE1; z-index:200; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:32px; padding:0 16px; }
  .loading-cosmos { width:min(280px,70vw); height:min(280px,70vw); position:relative; border-radius:50%; background:radial-gradient(circle at 50% 50%,#5A2208 0%,#3A1505 48%,#1F0B03 100%); box-shadow:0 0 0 1px rgba(233,184,114,.5),0 18px 48px rgba(84, 32, 46,.35),inset 0 0 40px rgba(0,0,0,.5); }
  .orbit-ring { position:absolute; border-radius:50%; border:1.5px solid rgba(233,184,114,.75); box-shadow:0 0 10px rgba(185, 111, 88,.25); animation:orbit-spin linear infinite; }
  .orbit-ring:nth-child(1){inset:5%;  animation-duration:20s; border-style:dashed;}
  .orbit-ring:nth-child(2){inset:17%; animation-duration:14s; animation-direction:reverse;}
  .orbit-ring:nth-child(3){inset:29%; animation-duration:8s;}
  .orbit-ring:nth-child(4){inset:40%; border-color:rgba(185, 111, 88,.9); animation-duration:4.5s; animation-direction:reverse;}
  .orbit-dot { position:absolute; width:10px; height:10px; border-radius:50%; top:-5px; left:50%; transform:translateX(-50%); background:#FCEAE1 !important; color:#FCEAE1 !important; box-shadow:0 0 8px 2px currentColor; }
  .orbit-ring:nth-child(4) .orbit-dot { background:#B96F58 !important; color:#B96F58 !important; }
  @keyframes orbit-spin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
  .orbit-center { position:absolute; inset:45%; border-radius:50%; background:radial-gradient(circle at 36% 34%,#ffffff 0%,#fff6d0 14%,#F3B25F 42%,#B96F58 100%); animation:pulse-glow 2.4s ease-in-out infinite; z-index:2; }
  .orbit-center::after{ content:''; position:absolute; inset:-90%; border-radius:50%; background:linear-gradient(to right,transparent 0%,rgba(255,246,208,.85) 49.3%,rgba(255,246,208,.85) 50.7%,transparent 100%),linear-gradient(to bottom,transparent 0%,rgba(255,246,208,.85) 49.3%,rgba(255,246,208,.85) 50.7%,transparent 100%); mix-blend-mode:screen; -webkit-mask-image:radial-gradient(circle,black 12%,transparent 62%); mask-image:radial-gradient(circle,black 12%,transparent 62%); pointer-events:none; animation:flare-spin 24s linear infinite; }
  @keyframes flare-spin{from{transform:rotate(0deg);}to{transform:rotate(360deg);}}
  @keyframes pulse-glow{0%,100%{box-shadow:0 0 10px 3px rgba(185, 111, 88,.55),0 0 26px 8px rgba(185, 111, 88,.35);}50%{box-shadow:0 0 16px 5px rgba(185, 111, 88,.8),0 0 40px 14px rgba(185, 111, 88,.5);}}
  .loading-steps { display:flex; flex-direction:column; gap:10px; text-align:center; }
  .loading-step { font-family:'DM Sans', system-ui, sans-serif; font-size:14px; letter-spacing:1.5px; color:#45232a; opacity:.6; transition:color 0.5s,opacity 0.5s; display:flex; align-items:center; gap:10px; justify-content:center; }
  .loading-step.active { color:#54202e; opacity:1; font-weight:700; }
  .loading-step.done { color:#805B58; opacity:.9; }
  .step-dot { width:6px; height:6px; border-radius:50%; background:currentColor; flex-shrink:0; }
  @media (prefers-reduced-motion: reduce) { .orbit-ring, .orbit-center, .orbit-center::after { animation:none; } }
  .results { max-width: 1000px; margin: 0 auto; padding: 20px 20px 80px; }

  /* ── COUPLE HEADER — LARGE VISIBLE NAMES ── */
  .couple-header { text-align:center; padding:50px 20px 44px; }
  .couple-names {
    font-family: var(--font-display);
    font-size: clamp(16px, 3.5vw, 48px);
    background: linear-gradient(135deg,var(--gold) 0%,var(--aurora-2) 45%,var(--aurora-1) 80%,var(--aurora-3) 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
    margin-bottom: 16px;
    display: block;
    filter: drop-shadow(0 0 28px rgba(84, 32, 46,0.5));
    line-height: 1.3;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }
  .couple-sub { font-family:var(--font-mono); font-size:12px; letter-spacing:4px; color:rgba(69, 35, 42,0.9); text-transform:uppercase; display:block; }

  /* ── SCORE CIRCLE ── */
  .score-hero { display:flex; justify-content:center; margin-bottom:48px; }
  .score-circle-wrap { text-align:center; }
  .score-circle { width:200px; height:200px; display:grid; place-items:center; margin:0 auto 16px; position:relative; }
  .score-svg { width:200px; height:200px; transform:rotate(-90deg); position:absolute; top:0; left:0; }
  .score-track { fill:none; stroke:rgba(84, 32, 46,0.05); stroke-width:10; }
  .score-fill { fill:none; stroke-width:10; stroke-linecap:round; stroke:url(#scoreGrad); }
  .score-inner { display:flex; flex-direction:column; align-items:center; justify-content:center; position:relative; z-index:10; }
  .score-num { font-family:var(--font-display); font-size:54px; font-weight:900; color:#45232a; line-height:1; display:block; text-shadow:0 0 32px rgba(185, 111, 88,0.7); }
  .score-pct { font-family:var(--font-mono); font-size:18px; color:rgba(69, 35, 42,1); margin-top:4px; display:block; }
  .score-label { font-family:var(--font-display); font-size:15px; letter-spacing:2px; color:var(--gold); margin-bottom:4px; }
  .score-tag { font-family:var(--font-mono); font-size:11px; letter-spacing:3px; color:#45232a; text-transform:uppercase; }
  .section-head { font-family:var(--font-display); font-size:13px; letter-spacing:3px; color:var(--aurora-3); text-transform:uppercase; margin-bottom:20px; display:flex; align-items:center; gap:12px; }
  .section-head::after { content:''; flex:1; height:1px; background:linear-gradient(to right,rgba(84, 32, 46,0.3),transparent); }
  .cards-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); gap:16px; margin-bottom:40px; }

  /* ── COMPAT CARD — HOVER GLOW ── */
  .compat-card {
    background: var(--glass);
    border: 1px solid var(--glass-border);
    border-radius: 16px;
    padding: 20px;
    backdrop-filter: blur(12px);
    transition: transform 0.32s ease, border-color 0.32s ease, box-shadow 0.32s ease;
    position: relative;
    overflow: hidden;
    cursor: pointer;
  }
  .compat-card::after {
    content: "";
    position: absolute;
    inset: 0;
    opacity: 0;
    transition: opacity 0.35s ease;
    z-index: 0;
    pointer-events: none;
    border-radius: 16px;
    background: var(--hov, linear-gradient(135deg,rgba(84, 32, 46,.2),rgba(84, 32, 46,.14)));
  }
  .compat-card:hover::after { opacity: 1; }
  .compat-card:hover {
    transform: translateY(-8px) scale(1.025);
    border-color: rgba(84, 32, 46,0.3);
    box-shadow: 0 24px 70px var(--hov-shadow, rgba(84, 32, 46,.45)), 0 0 50px rgba(84, 32, 46,.2);
  }
  .compat-card > * { position: relative; z-index: 1; }

  .card-head { display:flex; align-items:center; gap:10px; margin-bottom:14px; }
  .card-emoji { font-size:22px; }
  .card-name { font-family:var(--font-display); font-size:12px; letter-spacing:1px; color:#45232a; flex:1; }
  .card-score-num { font-family:var(--font-mono); font-size:18px; font-weight:700; color:var(--gold); }
  .prog-bar { height:6px; background:rgba(84, 32, 46,0.2); border-radius:3px; overflow:hidden; margin-bottom:8px; }
  .prog-fill { height:100%; border-radius:3px; background:var(--bar-color,linear-gradient(to right,var(--aurora-1),var(--aurora-2))); transition:width 1.5s cubic-bezier(0.4,0,0.2,1); width:0; }
  .prog-fill.animate { width:var(--target-width,0%); }
  .prog-label { display:flex; justify-content:space-between; font-family:var(--font-mono); font-size:10px; color:#45232a; letter-spacing:1px; }
  .sub-metrics { display:flex; flex-direction:column; gap:10px; }
  .sub-metric-row { display:flex; align-items:center; gap:10px; }
  .sub-metric-label { font-size:13px; color:rgba(69, 35, 42,1); width:130px; flex-shrink:0; font-style:italic; }
  .sub-metric-bar { flex:1; height:4px; background:rgba(84, 32, 46,0.2); border-radius:2px; overflow:hidden; }
  .sub-metric-fill { height:100%; border-radius:2px; background:var(--fill-c,var(--aurora-3)); transition:width 1.8s cubic-bezier(0.4,0,0.2,1); width:0; }
  .sub-metric-fill.animate { width:var(--w,0%); }
  .sub-metric-val { font-family:var(--font-mono); font-size:11px; color:var(--fill-c,var(--aurora-3)); width:32px; text-align:right; }
  .insight-box { background:rgba(84, 32, 46,0.08); border:1px solid rgba(84, 32, 46,0.25); border-radius:12px; padding:14px 16px; margin-top:12px; font-size:14px; font-style:italic; color:#45232a; line-height:1.6; }
  .insight-label { font-family:var(--font-mono); font-size:9px; letter-spacing:3px; color:var(--aurora-1); text-transform:uppercase; margin-bottom:6px; }
  .planet-row { display:grid; grid-template-columns:repeat(auto-fill,minmax(100px,1fr)); gap:12px; margin-bottom:40px; }
  .planet-item { background:var(--glass); border:1px solid var(--glass-border); border-radius:14px; padding:14px 10px; text-align:center; backdrop-filter:blur(8px); transition:transform 0.2s; }
  .planet-item:hover { transform:translateY(-4px); }
  .planet-symbol { font-size:28px; margin-bottom:6px; }
  .planet-name { font-family:var(--font-mono); font-size:9px; letter-spacing:2px; color:#45232a; text-transform:uppercase; margin-bottom:6px; }
  .planet-score { font-family:var(--font-display); font-size:16px; color:var(--gold); }
  .timeline { position:relative; padding:20px 0 20px 30px; margin-bottom:40px; }
  .timeline::before { content:''; position:absolute; left:8px; top:0; bottom:0; width:2px; background:linear-gradient(to bottom,var(--aurora-1),var(--aurora-2),var(--aurora-3)); }
  .tl-item { position:relative; margin-bottom:20px; padding-left:20px; }
  .tl-dot { position:absolute; left:-26px; top:6px; width:12px; height:12px; border-radius:50%; background:var(--dot-c,var(--aurora-1)); border:2px solid var(--void); box-shadow:0 0 12px var(--dot-c,var(--aurora-1)); }
  .tl-phase { font-family:var(--font-mono); font-size:10px; letter-spacing:2px; color:var(--dot-c,var(--aurora-1)); text-transform:uppercase; margin-bottom:3px; }
  .tl-desc { font-size:14px; color:rgba(69, 35, 42,1); font-style:italic; }
  .flags-grid { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:40px; }
  @media(max-width:600px){.flags-grid{grid-template-columns:1fr;}}
  .flags-col { background:var(--glass); border:1px solid var(--glass-border); border-radius:16px; padding:20px; }
  .flags-col-title { font-family:var(--font-mono); font-size:10px; letter-spacing:3px; text-transform:uppercase; margin-bottom:14px; }
  .flag-item { display:flex; align-items:flex-start; gap:10px; margin-bottom:10px; font-size:14px; color:#45232a; font-style:italic; }
  .flag-icon { flex-shrink:0; font-size:16px; }
  .ai-insights-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); gap:14px; margin-bottom:40px; }
  .ai-card { background:linear-gradient(135deg,rgba(84, 32, 46,0.08),rgba(84, 32, 46,0.05)); border:1px solid rgba(84, 32, 46,0.2); border-radius:14px; padding:18px; }
  .ai-card-title { font-family:var(--font-mono); font-size:10px; letter-spacing:3px; color:var(--aurora-1); text-transform:uppercase; margin-bottom:10px; }
  .ai-card-text { font-size:15px; color:#45232a; line-height:1.65; font-style:italic; }
  .reset-btn { display:block; margin:0 auto; padding:14px 40px; background:transparent; border:1px solid rgba(84, 32, 46,0.1); border-radius:50px; color:rgba(69, 35, 42,0.75); font-family:var(--font-mono); font-size:11px; letter-spacing:3px; text-transform:uppercase; cursor:pointer; transition:all 0.3s; }
  .reset-btn:hover { border-color:var(--aurora-1); color:var(--aurora-3); box-shadow:0 0 30px rgba(84, 32, 46,0.2); }
  .error-box { background:rgba(84, 32, 46,0.1); border:1px solid rgba(84, 32, 46,0.3); border-radius:12px; padding:14px 18px; color:#54202e; font-family:var(--font-mono); font-size:12px; letter-spacing:1px; margin-bottom:20px; text-align:center; }
  ::-webkit-scrollbar { width:6px; }
  ::-webkit-scrollbar-track { background:var(--void); }
  ::-webkit-scrollbar-thumb { background:rgba(84, 32, 46,0.4); border-radius:3px; }

  /* ── WHO LOVES MORE ── */
  .wlm-wrap { margin-bottom: 40px; }
  .wlm-card {
    background: linear-gradient(135deg, rgba(84, 32, 46,.07), rgba(84, 32, 46,.07));
    border: 1px solid rgba(84, 32, 46,.25);
    border-radius: 20px;
    padding: 28px 24px;
    position: relative;
    overflow: hidden;
  }
  .wlm-card::before {
    content: "♥";
    position: absolute;
    right: 24px; top: 16px;
    font-size: 80px;
    color: rgba(69, 35, 42,0.75);
    line-height: 1;
  }
  .wlm-disclaimer {
    font-family: var(--font-mono);
    font-size: 9px;
    letter-spacing: 2px;
    color: rgba(69, 35, 42,0.72);
    text-transform: uppercase;
    margin-bottom: 20px;
    text-align: center;
  }
  .wlm-persons { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; }
  @media(max-width:560px){ .wlm-persons { grid-template-columns: 1fr; } }
  .wlm-person { text-align: center; }
  .wlm-person-name {
    font-family: var(--font-display);
    font-size: 14px;
    letter-spacing: 1px;
    margin-bottom: 14px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .wlm-ring-wrap {
    width: 130px;
    height: 130px;
    position: relative;
    margin: 0 auto 14px;
  }
  .wlm-ring-svg { width: 130px; height: 130px; transform: rotate(-90deg); position: absolute; top:0; left:0; }
  .wlm-ring-bg { fill: none; stroke: rgba(84, 32, 46,0.05); stroke-width: 10; }
  .wlm-ring-fg { fill: none; stroke-width: 10; stroke-linecap: round; transition: stroke-dashoffset 1.8s cubic-bezier(.4,0,.2,1); }
  .wlm-ring-inner {
    position: absolute; inset: 0;
    display: flex; flex-direction: column;
    align-items: center; justify-content: center;
    gap: 0;
  }
  .wlm-pct-num {
    font-family: var(--font-display);
    font-size: 30px;
    font-weight: 900;
    line-height: 1;
  }
  .wlm-pct-sym { font-size: 14px; color: rgba(69, 35, 42,0.85); font-family: var(--font-mono); margin-top: 2px; }
  .wlm-label {
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: rgba(69, 35, 42,0.75);
    margin-bottom: 6px;
  }
  .wlm-bar-wrap { height: 6px; background: rgba(84, 32, 46,0.2); border-radius: 3px; overflow: hidden; margin-bottom: 6px; }
  .wlm-bar-fill { height: 100%; border-radius: 3px; transition: width 1.8s cubic-bezier(.4,0,.2,1); width: 0; }
  .wlm-bar-fill.animate { width: var(--w, 0%); }
  .wlm-intensity-label {
    font-size: 12px;
    font-style: italic;
    color: rgba(69, 35, 42,0.8);
    font-family: var(--font-body);
    margin-top: 4px;
  }
  .wlm-vs {
    position: relative;
    height: 6px;
    background: rgba(84, 32, 46,0.05);
    border-radius: 3px;
    overflow: hidden;
    margin: 8px 0 20px;
  }
  .wlm-vs-fill1 { position: absolute; left: 0; top: 0; height: 100%; border-radius: 3px 0 0 3px; transition: width 1.8s cubic-bezier(.4,0,.2,1); }
  .wlm-vs-fill2 { position: absolute; right: 0; top: 0; height: 100%; border-radius: 0 3px 3px 0; transition: width 1.8s cubic-bezier(.4,0,.2,1); }
  .wlm-vs-labels { display: flex; justify-content: space-between; font-family: var(--font-mono); font-size: 10px; color: rgba(69, 35, 42,0.72); margin-bottom: 4px; }
  .wlm-insight {
    background: rgba(84, 32, 46,0.08);
    border: 1px solid rgba(84, 32, 46,.18);
    border-radius: 12px;
    padding: 14px 16px;
    margin-bottom: 14px;
  }
  .wlm-insight-lbl { font-family: var(--font-mono); font-size: 9px; letter-spacing: 2px; text-transform: uppercase; color: #54202e; margin-bottom: 6px; }
  .wlm-insight-txt { font-size: 14px; color: rgba(69, 35, 42,1); line-height: 1.7; font-style: italic; }
  .wlm-pattern-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: rgba(84, 32, 46,.1);
    border: 1px solid rgba(84, 32, 46,.25);
    border-radius: 50px;
    padding: 6px 16px;
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 2px;
    text-transform: uppercase;
    color: #54202e;
    margin-bottom: 14px;
  }
  .wlm-confidence {
    display: flex;
    align-items: center;
    gap: 10px;
    font-family: var(--font-mono);
    font-size: 10px;
    color: rgba(69, 35, 42,0.72);
    letter-spacing: 1px;
    text-transform: uppercase;
    margin-top: 4px;
  }
  .wlm-conf-bar { flex: 1; height: 3px; background: rgba(84, 32, 46,0.2); border-radius: 2px; overflow: hidden; }
  .wlm-conf-fill { height: 100%; background: linear-gradient(to right, #54202e, #54202e); border-radius: 2px; transition: width 2s ease; width: 0; }
  .wlm-conf-fill.animate { width: var(--w, 0%); }

`;

const styleEl = document.createElement("style");
styleEl.textContent = css;
document.head.appendChild(styleEl);

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const YEARS = Array.from({ length: 120 }, (_, i) => new Date().getFullYear() - i);

// Gender is collected separately for each partner. It is optional and is not used in the Sun-sign comparison.
const GENDER_OPTIONS = ["Male", "Female", "Other", "Prefer not to say"] as const;
const GENDER_KEY: Record<string, string> = { Male: "male", Female: "female", Other: "other", "Prefer not to say": "preferNot" };
type Person = { name: string; gender: string; day: string; month: string; year: string; time: string; place: PlaceResult | null };
const empty = (): Person => ({ name: "", gender: "", day: "", month: "", year: "", time: "", place: null });

function Starfield() {
  const stars = Array.from({ length: 120 }, (_, i) => ({
    id: i, x: Math.random() * 100, y: Math.random() * 100,
    size: Math.random() * 2.5 + 0.5,
    d: (Math.random() * 4 + 2).toFixed(1),
    delay: (Math.random() * 6).toFixed(2),
    op: (Math.random() * 0.6 + 0.2).toFixed(2),
  }));
  return (
    <div className="starfield">
      {stars.map(s => (
        <div key={s.id} className="star" style={{ left:`${s.x}%`, top:`${s.y}%`, width:s.size, height:s.size, "--d":`${s.d}s`, "--delay":`${s.delay}s`, "--op":s.op } as CSSProperties} />
      ))}
    </div>
  );
}

const formCss = `
.cc-stage{position:relative;background:radial-gradient(120% 70% at 85% 0%,rgba(244,200,190,.35),transparent 60%),radial-gradient(90% 60% at 0% 100%,rgba(244,196,184,.32),transparent 60%),linear-gradient(180deg,#FCEAE1 0%,#F9E4DD 55%,#F5DCD0 100%);}
.cc-deco{position:absolute;inset:0;overflow:hidden;pointer-events:none;}
.cc-deco svg{position:absolute;}
.cc-wheel{top:-190px;left:-170px;width:480px;opacity:.5;}
.cc-lotus{left:-14px;bottom:6px;width:210px;opacity:.75;}
.cc-wave{left:0;right:0;bottom:0;width:100%;height:170px;opacity:.55;}
.cc-hero{position:relative;text-align:center;padding:52px 20px 14px;}
.cc-brand{display:flex;align-items:center;justify-content:center;gap:14px;color:#54202e;font-size:19px;font-weight:700;font-family:Georgia,"Times New Roman",serif;}
.cc-brand::before,.cc-brand::after{content:"";width:min(130px,18vw);height:1px;background:linear-gradient(90deg,transparent,#B96F58);}
.cc-brand::after{transform:scaleX(-1);}
.cc-title{position:relative;display:inline-block;color:#54202e;font-size:clamp(30px,4.6vw,48px);font-weight:700;line-height:1.15;margin:6px 0 4px;}
.cc-flourish{position:absolute;right:-92px;top:-4px;width:84px;}
.cc-sub{color:#805B58;font-size:18px;font-style:italic;line-height:1.55;max-width:680px;margin:0 auto;}
.cc-star{display:block;margin:6px auto 0;width:150px;}
.cc-wrap{position:relative;max-width:1140px;margin:0 auto;padding:0 24px 56px;}
.cc-forms{display:grid;grid-template-columns:minmax(0,1fr) 64px minmax(0,1fr);gap:14px;align-items:stretch;}
.cc-link{align-self:center;display:flex;align-items:center;justify-content:center;}
.cc-card{--accent:#B96F58;--tint:#FCEAE1;display:flex;flex-direction:column;min-width:0;background:rgba(255,249,242,.94);border-radius:24px;border:1px solid rgba(185,111,88,.28);box-shadow:0 22px 48px -30px rgba(84,32,46,.45),0 2px 10px -6px rgba(84,32,46,.15);}
.cc-card[data-side="2"]{--accent:#8E4F43;--tint:#F5DCD0;border-color:rgba(142,79,67,.25);}
.cc-head{display:flex;align-items:center;gap:18px;padding:13px 28px;border-radius:24px 24px 0 0;background:linear-gradient(110deg,var(--tint),#FFF4EC 90%);border-bottom:1px solid rgba(255,255,255,.9);}
.cc-mono{width:64px;height:64px;flex-shrink:0;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--tint);color:#54202e;border:3px solid #fff;box-shadow:0 0 0 1px rgba(185,111,88,.35);font-size:28px;font-weight:600;font-family:Georgia,"Times New Roman",serif;}
.cc-head small{display:block;color:var(--accent);font-size:17px;font-family:Georgia,"Times New Roman",serif;}
.cc-head h2{color:#54202e;font-size:25px;font-weight:700;margin-top:0;}
.cc-body{flex:1;padding:4px 28px 18px;}
.cc-group{display:flex;align-items:center;gap:12px;margin:16px 0 8px;color:#54202e;font-size:17px;font-weight:700;font-family:Georgia,"Times New Roman",serif;}
.cc-group svg{color:var(--accent);}
.cc-field{margin-bottom:12px;min-width:0;}
.cc-label{display:block;color:#54202e;font-size:14px;font-weight:700;margin-bottom:6px;}
.cc-label span{font-weight:400;color:#805B58;}
.cc-ic{position:relative;}
.cc-ic>svg{position:absolute;left:14px;top:25px;transform:translateY(-50%);color:var(--accent);pointer-events:none;z-index:1;}
.cc-card .cc-input,.cc-card .ratna-input{width:100%;min-width:0;height:50px;background:#FFFDF9;border:1px solid rgba(84,32,46,.16);border-radius:13px;padding:0 14px;color:#45232a;font-size:16px;outline:none;transition:border-color .18s,box-shadow .18s;}
.cc-card .cc-ic .cc-input,.cc-card .cc-ic .ratna-input{padding-left:42px;}
.cc-card .ratna-input.pr-11{padding-right:2.5rem;}
.cc-card .cc-input:focus,.cc-card .ratna-input:focus{border-color:var(--accent);box-shadow:0 0 0 4px rgba(185,111,88,.18);}
.cc-card [aria-invalid="true"],.cc-card .cc-dob[data-invalid="true"] .cc-input{border-color:#B4532F;background:#FFF4EC;}
.cc-dob{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr) minmax(0,1.25fr);gap:8px;}
.cc-dob .cc-input{padding:0 10px;}
.cc-pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));column-gap:14px;row-gap:14px;align-items:start;}
.cc-pair .cc-field{margin-bottom:0;}
.cc-hint{margin-top:10px;color:#805B58;font-size:13px;line-height:1.5;}
.cc-err{margin-top:6px;color:#9B3A1E;font-size:13.5px;line-height:1.45;font-weight:500;}
.cc-actions{margin-top:18px;text-align:center;}
.cc-go{display:flex;align-items:center;justify-content:center;gap:22px;}
.cc-go i{flex:0 1 150px;height:1px;background:linear-gradient(90deg,transparent,#B96F58);}
.cc-go i:last-child{transform:scaleX(-1);}
.cc-submit{display:inline-flex;align-items:center;justify-content:center;gap:12px;width:100%;max-width:400px;min-height:58px;padding:0 30px;border:1px solid rgba(217,163,143,.6);border-radius:999px;background:linear-gradient(135deg,#722E40,#54202e);color:#FCEAE1;font-size:19px;font-weight:700;font-family:Georgia,"Times New Roman",serif;cursor:pointer;box-shadow:0 18px 34px -16px rgba(84,32,46,.85);transition:transform .18s,box-shadow .18s;}
.cc-submit:hover{transform:translateY(-1px);box-shadow:0 22px 38px -16px rgba(84,32,46,.9);}
.cc-submit:focus-visible{outline:3px solid #B96F58;outline-offset:3px;}
.cc-nudge{max-width:520px;margin:0 auto 14px;padding:12px 16px;border-radius:14px;background:#FFF4EC;border:1px solid rgba(185,111,88,.5);color:#54202e;font-size:14.5px;}
.cc-foot{display:flex;align-items:flex-start;justify-content:center;gap:8px;max-width:680px;margin:16px auto 0;color:#805B58;font-size:14px;font-style:italic;line-height:1.6;}
.cc-foot svg{flex-shrink:0;margin-top:3px;}
@media(max-width:1240px){.cc-flourish{display:none;}}
@media(max-width:860px){
  .cc-wrap{padding:0 14px 48px;}
  .cc-hero{padding:76px 16px 18px;}
  .cc-wheel,.cc-lotus{display:none;}
  .cc-forms{grid-template-columns:minmax(0,1fr);gap:10px;}
  .cc-head{padding:16px 18px;gap:14px;}
  .cc-mono{width:54px;height:54px;font-size:23px;}
  .cc-body{padding:4px 18px 22px;}
  .cc-go i{display:none;}
}
@media(prefers-reduced-motion:reduce){.cc-submit{transition:none}.cc-submit:hover{transform:none}}
`;

/** Two interlinked rings with a small heart: the mark between the two people. */
const Rings = () => (
  <svg width="62" height="52" viewBox="0 0 62 52" aria-hidden="true">
    <path d="M31 14c-4-3-7-5-7-8a3.5 3.5 0 0 1 7-1 3.5 3.5 0 0 1 7 1c0 3-3 5-7 8z" fill="#D9766A" />
    <circle cx="23" cy="33" r="15" fill="none" stroke="#B96F58" strokeWidth="2.4" />
    <circle cx="39" cy="33" r="15" fill="none" stroke="#D9A38F" strokeWidth="2.4" />
  </svg>
);

const HeartFlourish = () => (
  <svg className="cc-flourish" viewBox="0 0 90 48" aria-hidden="true" fill="none" stroke="#DB7F7F" strokeWidth="2" strokeLinecap="round">
    <path d="M2 40c14 3 27-1 34-9C44 22 48 8 38 6c-7-1-10 6-10 9 0-4-6-11-13-8-9 4-2 20 17 30 12 6 30 2 54-14" />
  </svg>
);

const StarRule = () => (
  <svg className="cc-star" viewBox="0 0 150 18" aria-hidden="true">
    <path d="M10 9h52M88 9h52" stroke="#B96F58" strokeOpacity=".6" />
    <path d="M75 0l2.5 6.5L84 9l-6.500 2.500L75 18l-2.500-6.500L66 9l6.500-2.500z" fill="#8E4F43" />
  </svg>
);

/** Quiet background art, hidden from screen readers and never in the way of a tap. */
const Decor = () => (
  <div className="cc-deco" aria-hidden="true">
    <svg className="cc-wheel" viewBox="0 0 400 400" fill="none" stroke="#B96F58" strokeWidth="1">
      {[198, 160, 122].map((r) => <circle key={r} cx="200" cy="200" r={r} strokeOpacity=".55" />)}
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1="322" y1="200" x2="398" y2="200" strokeOpacity=".55" transform={`rotate(${i * 30} 200 200)`} />)}
      {Array.from({ length: 12 }, (_, i) => <circle key={i} cx="379" cy="200" r="3" fill="#B96F58" stroke="none" transform={`rotate(${i * 30 + 15} 200 200)`} />)}
    </svg>
    <svg className="cc-wave" viewBox="0 0 1440 170" preserveAspectRatio="none">
      <path d="M0 90c190-60 330 60 560 40s330-90 540-60 260 30 340-10v110H0z" fill="#F6CFC3" fillOpacity=".55" />
      <path d="M0 130c240-30 380 30 640 20s420-70 800-40v60H0z" fill="#F9DEC6" fillOpacity=".8" />
    </svg>
    <svg className="cc-lotus" viewBox="0 0 200 130">
      <g fill="#F0A9A6" fillOpacity=".75" stroke="#DB7F7F" strokeOpacity=".5">
        <path d="M100 112C80 86 82 46 100 14c18 32 20 72 0 98z" />
        <path d="M100 112C68 102 46 70 46 36c30 10 52 40 54 76z" />
        <path d="M100 112c32-10 54-42 54-76-30 10-52 40-54 76z" />
        <path d="M100 112C66 122 28 104 10 74c34-8 70 8 90 38z" />
        <path d="M100 112c34 10 72-8 90-38-34-8-70 8-90 38z" />
      </g>
      <path d="M40 118c35 10 85 10 120 0" stroke="#B96F58" strokeOpacity=".6" fill="none" />
    </svg>
  </div>
);

type FieldErrors = { name?: string; dob?: string; time?: string; place?: string };

/** Something typed into time or place that would otherwise be dropped silently. */
type Unfinished = { time: boolean; place: boolean };
const NOTHING_UNFINISHED: Unfinished = { time: false, place: false };

const unfinishedIn = (idp: string, p: Person): Unfinished => ({
  time: !p.time && !!(document.getElementById(`${idp}-time`) as HTMLInputElement | null)?.validity.badInput,
  place: !p.place && !!(document.getElementById(`${idp}-place`) as HTMLInputElement | null)?.value.trim(),
});

/** Name and a real past date are required. Birth time and place are optional, but a half-entered one is never ignored. */
function personErrors(p: Person, who: string, unfinished: Unfinished = NOTHING_UNFINISHED): FieldErrors {
  const e: FieldErrors = {};
  if (!p.name.trim()) e.name = i18n.t("compat.form.errName");
  else if (!isValidName(p.name)) e.name = NAME_FORMAT_MESSAGE;
  if (!p.day || !p.month || !p.year) e.dob = i18n.t("compat.form.errDob");
  else {
    const day = +p.day, month = +p.month, year = +p.year;
    const dt = new Date(year, month - 1, day);
    if (dt.getFullYear() !== year || dt.getMonth() !== month - 1 || dt.getDate() !== day) e.dob = i18n.t("compat.errors.noSuchDate", { who });
    else if (dt > new Date()) e.dob = i18n.t("compat.errors.future", { who });
  }
  if ((p.time && !isValidTime(p.time)) || (!p.time && unfinished.time)) e.time = i18n.t("compat.errors.invalidTime", { who });
  if (!p.place && unfinished.place) e.place = i18n.t("compat.form.errPlacePick");
  return e;
}

const hasErrors = (e: FieldErrors) => Object.keys(e).length > 0;

function PersonForm({ idp, side, title, kicker, namePlaceholder, data, errors, onChange }: { idp: string; side: 1 | 2; title: string; kicker: string; namePlaceholder: string; data: Person; errors: FieldErrors; onChange: (p: Person) => void }) {
  const { t } = useTranslation();
  const up = <K extends keyof Person>(k: K, v: Person[K]) => onChange({ ...data, [k]: v });
  const initial = Array.from(data.name.trim())[0]?.toUpperCase();
  const aria = (k: keyof FieldErrors) => ({ "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `${idp}-${k}-err` : undefined });
  const err = (k: keyof FieldErrors) => errors[k] && <p id={`${idp}-${k}-err`} className="cc-err">{errors[k]}</p>;
  return (
    <section className="cc-card" data-side={side} data-testid={`cc-card-${side}`} aria-labelledby={`${idp}-title`}>
      <header className="cc-head">
        <div className="cc-mono" aria-hidden="true">{initial ?? <User size={22} />}</div>
        <div>
          <small>{kicker}</small>
          <h2 id={`${idp}-title`}>{title}</h2>
        </div>
      </header>
      <div className="cc-body">
        <div className="cc-group"><User size={20} />{t("compat.form.about")}</div>
        <div className="cc-field">
          <label htmlFor={`${idp}-name`} className="cc-label">{t("compat.form.name")}</label>
          <div className="cc-ic">
            <User size={18} />
            <input id={`${idp}-name`} className="cc-input" maxLength={60} autoComplete="off" required {...aria("name")} value={data.name} onChange={e => up("name", cleanNameInput(e.target.value))} placeholder={namePlaceholder} />
          </div>
          {err("name")}
        </div>
        <div className="cc-field">
          <label htmlFor={`${idp}-gender`} className="cc-label">{t("compat.form.gender")} <span>{t("compat.form.optional")}</span></label>
          <select id={`${idp}-gender`} className="cc-input" value={data.gender} onChange={e => up("gender", e.target.value)}>
            <option value="">{t("compat.form.selectGender")}</option>
            {GENDER_OPTIONS.map(g => <option key={g} value={g}>{t(`compat.gender.${GENDER_KEY[g]}`, { defaultValue: g })}</option>)}
          </select>
        </div>

        <div className="cc-group"><CalendarDays size={20} />{t("compat.form.birthDetails")}</div>
        <div className="cc-field">
          <label htmlFor={`${idp}-day`} className="cc-label">{t("compat.form.dob")}</label>
          <div className="cc-dob" data-invalid={!!errors.dob}>
            <select id={`${idp}-day`} className="cc-input" aria-label={t("compat.form.dayAria", { title })} {...aria("dob")} value={data.day} onChange={e => up("day", e.target.value)}>
              <option value="">{t("compat.form.dd")}</option>
              {DAYS.map(d => <option key={d} value={d}>{String(d).padStart(2,"0")}</option>)}
            </select>
            <select id={`${idp}-month`} className="cc-input" aria-label={t("compat.form.monthAria", { title })} value={data.month} onChange={e => up("month", e.target.value)}>
              <option value="">{t("compat.form.mm")}</option>
              {MONTHS.map((m, i) => <option key={m} value={i+1}>{t(`compat.months.${i}`, { defaultValue: m })}</option>)}
            </select>
            <select id={`${idp}-year`} className="cc-input" aria-label={t("compat.form.yearAria", { title })} value={data.year} onChange={e => up("year", e.target.value)}>
              <option value="">{t("compat.form.yyyy")}</option>
              {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          {err("dob")}
        </div>
        <div className="cc-pair">
          <div className="cc-field">
            <label htmlFor={`${idp}-time`} className="cc-label">{t("compat.form.birthTime")} <span>{t("compat.form.optional")}</span></label>
            <div className="cc-ic">
              <Clock size={18} />
              <input id={`${idp}-time`} className="cc-input" type="time" {...aria("time")} value={data.time} onChange={e => up("time", e.target.value)} />
            </div>
            {err("time")}
          </div>
          <div className="cc-field">
            <label htmlFor={`${idp}-place`} className="cc-label">{t("compat.form.birthPlace")} <span>{t("compat.form.optional")}</span></label>
            <div className="cc-ic">
              <MapPin size={18} />
              <LocationPicker hideChevron inputId={`${idp}-place`} value={data.place} onSelect={v => up("place", v)} error={errors.place} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function LoadingScreen() {
  const { t } = useTranslation();
  const steps = [t("compat.loading.step1"), t("compat.loading.step2"), t("compat.loading.step3")];
  return <FullScreenLoader title={t("compat.loading.title")} description={t("compat.loading.description")} steps={steps} testId="compatibility-loader" />;
}

type Result = { p1: Person; p2: Person };

/** The result is the Vedic Ashtakoota Guna Milan (and Mangal Dosha) from both people's sidereal Moon positions: see GunaMilanPanel. */
function Results({ result, onReset, onAddDetails }: { result: Result; onReset: () => void; onAddDetails: () => void }) {
  const { t } = useTranslation();
  const { p1, p2 } = result;
  const wide = "mx-auto w-full max-w-[1440px] px-3 sm:w-[94%] sm:px-0";
  return (
    <div data-testid="cc-results" className="relative overflow-hidden pb-24 text-[#45232a]" style={{ fontFamily: "'DM Sans', system-ui, sans-serif", background: "linear-gradient(180deg,#FBEAF1 0%,#FDF3EC 340px,#FBF0F4 100%)" }}>
      {/* Small astrology ornaments; purely decorative. */}
      <svg aria-hidden="true" viewBox="0 0 200 200" className="pointer-events-none absolute -left-24 -top-16 h-80 w-80 text-[#C79A4B] opacity-30" fill="none" stroke="currentColor" strokeWidth="0.8">
        <circle cx="100" cy="100" r="96" /><circle cx="100" cy="100" r="72" /><circle cx="100" cy="100" r="42" />
        {Array.from({ length: 12 }, (_, i) => <line key={i} x1="100" y1="4" x2="100" y2="28" transform={`rotate(${i * 30} 100 100)`} />)}
        <path d="M100 58l10 32 32 10-32 10-10 32-10-32-32-10 32-10z" />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 200 160" className="pointer-events-none absolute -right-6 top-6 hidden h-48 w-60 md:block" fill="none">
        <circle cx="86" cy="82" r="46" stroke="#C24E7E" strokeOpacity="0.35" strokeWidth="3" />
        <circle cx="128" cy="82" r="46" stroke="#7B4BA0" strokeOpacity="0.35" strokeWidth="3" />
        <path d="M107 30c-13-8-9-17-3-15 2 .6 3 2.4 3 4 0-1.6 1-3.4 3-4 6-2 10 7-3 15z" fill="#C24E7E" fillOpacity="0.55" />
        {[[24, 30], [176, 24], [184, 128], [30, 132]].map(([x, y]) => <path key={`${x}-${y}`} d={`M${x} ${y - 8}l2 6 6 2-6 2-2 6-2-6-6-2 6-2z`} fill="#C79A4B" fillOpacity="0.6" />)}
      </svg>

      <div className="relative px-4 pb-6 pt-14 text-center">
        <h1 className="font-home-serif text-[clamp(28px,4.6vw,50px)] font-bold leading-tight text-[#4B1747] [overflow-wrap:anywhere]">
          {t("features.compatibility.name", { defaultValue: FEATURES.compatibility.name })}
        </h1>
        <svg aria-hidden="true" viewBox="0 0 160 14" className="mx-auto mt-2 h-3 w-40" fill="none">
          <path d="M0 7h62M98 7h62" stroke="#C79A4B" />
          <path d="M80 12C70 6 73 1 77 2c2 .4 3 2 3 3 0-1 1-2.6 3-3 4-1 7 4-3 10z" fill="#C24E7E" />
        </svg>
        <p className="mt-2 text-base text-[#7A5A70] sm:text-lg">{t("compatReading.ui.readingForTwo")}</p>
      </div>

      <div className="relative">
        <GunaMilanPanel people={[p1,p2]} onAddDetails={onAddDetails}/>

        <div className={wide}>
          <div className="grid items-stretch gap-5 lg:grid-cols-2 lg:gap-6">
            <div className="min-w-0 rounded-3xl border border-[#D9B36C]/30 bg-[#FFFBF8] p-5 sm:p-6">
              <h2 className="font-home-serif text-xl font-semibold text-[#4B1747]">{t("compat.results.howMadeTitle")}</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-[#5C3F53]">{t("compat.results.howMadeBody")}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-[#5C3F53]">
                <Trans i18nKey="compat.vedic.link" components={{ kundali: <Link to="/birth-chart" className="font-bold text-[#4B1747] underline">x</Link> }} />
              </p>
            </div>
            <AskDivyaSection wide className="!mt-0 !rounded-3xl !border-[#7B4BA0]/25 !bg-gradient-to-br !from-[#FFFBF8] !to-[#F4EBFB] sm:!p-6" feature="compatibility" context={`${p1.name} and ${p2.name}. Vedic Ashtakoota Guna Milan from both people's sidereal Moon sign and Nakshatra, with Mangal Dosha: see the result on this page. It is traditional guidance for reflection, not a prediction.`} />
          </div>

          <p className="mx-auto mb-6 mt-6 max-w-[760px] text-center text-sm italic leading-relaxed text-[#7A5A70]">
            {t("compat.results.disclaimer")}
          </p>
          <button type="button" onClick={onReset} className="mx-auto flex max-w-full items-center gap-2 rounded-full border-2 border-[#4B1747] bg-[#FFFBF8] px-8 py-3.5 text-base font-bold text-[#4B1747] transition-colors hover:bg-[#4B1747] hover:text-[#FFF4F8]">
            <RefreshCw size={18} aria-hidden="true" className="shrink-0" />{t("compat.results.compareAnother")}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const { t } = useTranslation();
  useFeatureTitle(FEATURES.compatibility);
  const [p1,setP1] = useState<Person>(empty());
  const [p2,setP2] = useState<Person>(empty());
  // The logged-in user is person 1: their saved details fill person 1's EMPTY fields only. Person 2 is someone else and is
  // never prefilled, and nothing entered for person 2 is ever saved to the user's profile.
  const { saveNew } = usePrefill(["name", "dateOfBirth", "birthTime", "birthPlace"], (p) => {
    setP1((cur) => {
      const n = { ...cur };
      if (!cur.name && p.firstName) n.name = p.firstName;
      if (!cur.day && !cur.month && !cur.year && p.dateOfBirth) { const [y, m, d] = p.dateOfBirth.split("-").map(Number); n.year = String(y); n.month = String(m); n.day = String(d); }
      if (!cur.time && p.birthTime) n.time = p.birthTime;
      if (!cur.place && p.birthPlace) n.place = toPlaceResult(p.birthPlace);
      return n;
    });
  });
  const [phase,setPhase] = useState("form");
  const [result,setResult] = useState<Result | null>(null);
  const [error,setError] = useState("");
  // Field messages appear only after a submit attempt, never on first load; they then follow what is typed.
  const [submitted,setSubmitted] = useState(false);
  const [unfinished,setUnfinished] = useState({ cc1: NOTHING_UNFINISHED, cc2: NOTHING_UNFINISHED });
  const runRef = useRef(0);

  // Scroll offset carries over across phase changes, so reset it when the view changes.
  useEffect(() => { window.scrollTo(0, 0); }, [phase]);

  // Back button returns to form from loading/results phases
  useBackOverride(
    phase !== "form" ? () => { runRef.current++; setPhase("form"); setResult(null); setError(""); } : null,
    [phase],
  );

  const errors1 = submitted ? personErrors(p1, t("compat.form.person1"), unfinished.cc1) : {};
  const errors2 = submitted ? personErrors(p2, t("compat.form.person2"), unfinished.cc2) : {};

  const compute = useCallback(async () => {
    if (phase !== "form") return; // ignore double submits
    setError("");
    setSubmitted(true);
    const half = { cc1: unfinishedIn("cc1", p1), cc2: unfinishedIn("cc2", p2) };
    setUnfinished(half);
    const bad = [["cc1", personErrors(p1, i18n.t("compat.form.person1"), half.cc1)], ["cc2", personErrors(p2, i18n.t("compat.form.person2"), half.cc2)]] as const;
    const first = bad.find(([, e]) => hasErrors(e));
    if (first) {
      const field = Object.keys(first[1])[0];
      document.getElementById(`${first[0]}-${field === "dob" ? "day" : field}`)?.focus();
      return;
    }
    // Checked first, so a wrong name or date is reported before any sign-in prompt.
    if (!requireSignIn(() => { void compute(); })) return; // signed out: ask, keep the form, then run this once
    saveNew({ fullName: p1.name.trim(), gender: "", dateOfBirth: `${p1.year}-${String(p1.month).padStart(2, "0")}-${String(p1.day).padStart(2, "0")}`, birthTime: p1.time, birthTimeUnknown: false, birthPlace: p1.place });
    const run = ++runRef.current;
    setPhase("loading");
    try {
      const checkRes = await authedFetch(`${AUTH_API_BASE_URL}/compatibility/check`, { method: "POST" });
      if (!checkRes.ok) {
        const body = await checkRes.json().catch(() => null);
        if (run !== runRef.current) return;
        setPhase("form");
        setError(body?.message || i18n.t("compat.errors.unavailable"));
        return;
      }
    } catch (err) {
      if (run !== runRef.current) return;
      setPhase("form");
      if (!(err instanceof SignInRequiredError)) setError(i18n.t("compat.errors.usageLimit"));
      return;
    }
    // Short pause so the progress steps can be read; the comparison itself is computed instantly.
    await new Promise(r => setTimeout(r, 1300));
    if (run !== runRef.current) return; // user went back while loading
    setResult({ p1: { ...p1, name: p1.name.trim() }, p2: { ...p2, name: p2.name.trim() } });
    setPhase("results");
  },[p1,p2,phase]);

  return (
    <div className="universe-app">
      <Starfield/>
      <div className="nebula-blob" style={{width:600,height:600,top:"-200px",left:"-200px",background:"radial-gradient(circle,rgba(84, 32, 46,0.15),transparent 70%)",animationDuration:"18s"}}/>
      <div className="nebula-blob" style={{width:500,height:500,bottom:"10%",right:"-150px",background:"radial-gradient(circle,rgba(84, 32, 46,0.12),transparent 70%)",animationDuration:"22s",animationDelay:"3s"}}/>
      <div className="nebula-blob" style={{width:400,height:400,top:"40%",left:"30%",background:"radial-gradient(circle,rgba(84, 32, 46,0.07),transparent 70%)",animationDuration:"25s",animationDelay:"6s"}}/>
      {phase==="loading" && <LoadingScreen/>}
      <div className="content" style={{display:phase==="loading"?"none":"block"}}>
        {phase==="form" && (
          <>
            <style>{formCss}</style>
            <div className="cc-stage">
              <Decor />
              <div className="cc-hero">
                <div className="cc-brand">MyBhagya</div>
                <h1 className="cc-title">{t("compat.form.heading")}<HeartFlourish /></h1>
                <p className="cc-sub">{t("compat.form.subheading")}</p>
                <StarRule />
              </div>
              <form className="cc-wrap" noValidate onSubmit={(e) => { e.preventDefault(); void compute(); }}>
                <div className="cc-forms">
                  <PersonForm idp="cc1" side={1} title={t("compat.form.person1")} kicker={t("compat.form.yours")} namePlaceholder={t("compat.form.yourName")} data={p1} errors={errors1} onChange={setP1}/>
                  <div className="cc-link"><Rings /></div>
                  <PersonForm idp="cc2" side={2} title={t("compat.form.person2")} kicker={t("compat.form.partners")} namePlaceholder={t("compat.form.theirName")} data={p2} errors={errors2} onChange={setP2}/>
                </div>
                <div className="cc-actions">
                  {error && <div role="alert" className="cc-nudge">{error}</div>}
                  {(hasErrors(errors1) || hasErrors(errors2)) && <div role="alert" className="cc-nudge" data-testid="cc-nudge">{t("compat.form.checkDetails")}</div>}
                  <div className="cc-go"><i aria-hidden="true" /><button type="submit" className="cc-submit">{t("compat.form.compare")} <Sparkles size={18}/></button><i aria-hidden="true" /></div>
                </div>
                <p className="cc-foot"><ShieldCheck size={16} aria-hidden="true" /><span>{t("compat.form.whyAsk")}</span></p>
              </form>
            </div>
          </>
        )}
        {phase==="results" && result && (
          <Results result={result} onAddDetails={()=>{setPhase("form");setResult(null);}} onReset={()=>{setPhase("form");setResult(null);setSubmitted(false);setUnfinished({ cc1: NOTHING_UNFINISHED, cc2: NOTHING_UNFINISHED });setP1(empty());setP2(empty());}}/>
        )}
        {(phase==="form" || phase==="results") && <CompatibilityEducation/>}
      </div>
    </div>
  );
}
