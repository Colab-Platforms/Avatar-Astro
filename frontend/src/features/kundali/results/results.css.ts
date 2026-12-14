const STYLE_ID = "kundali-results-css";

/**
 * Birth-chart results visual system — the app's "Rose Gold Elegance" look.
 * One card style everywhere (`.bc-card`), Cinzel section titles, hairline
 * dividers instead of nested boxes, and two-column grids on wide screens so
 * the page uses its width. Tokens mirror src/index.css + features/ratna/ratna.css.
 */
export const resultsCss = `
.bc{max-width:1280px;margin:0 auto;padding:24px 28px 80px;display:flex;flex-direction:column;gap:18px;color:#45232A;font-family:'DM Sans',system-ui,sans-serif;}
@media(max-width:560px){.bc{padding:18px 14px 64px;gap:14px;}}

.bc-card{background:#FFF8F3;border:1px solid rgba(84,32,46,0.22);border-radius:16px;box-shadow:0 2px 14px rgba(84,32,46,0.06);padding:22px 24px;}
@media(max-width:560px){.bc-card{padding:18px 16px;}}

.bc-title{font-family:Cinzel,Georgia,serif;font-weight:600;font-size:clamp(18px,2.6vw,23px);color:#54202e;margin:0 0 3px;letter-spacing:0.01em;}
.bc-sub{color:#805B58;font-size:13.5px;margin:0 0 16px;}
.bc-divh{height:1px;background:rgba(84,32,46,0.12);border:0;margin:0;}
.bc-tag{display:inline-block;background:#FCEAE1;color:#8E4F43;font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;padding:3px 9px;border-radius:20px;vertical-align:middle;margin-left:8px;border:1px solid #EBCBBE;}

/* two-column on wide, single on narrow */
.bc-grid-2{display:grid;grid-template-columns:1fr 1fr;column-gap:44px;}
@media(max-width:900px){.bc-grid-2{grid-template-columns:1fr;column-gap:0;}}

/* hero */
.bc-hero{display:grid;grid-template-columns:1.35fr 0.65fr;gap:28px;align-items:center;}
.bc-eyebrow{font-size:11.5px;font-weight:700;letter-spacing:0.2em;text-transform:uppercase;color:#B96F58;margin-bottom:8px;}
.bc-hero-art{aspect-ratio:1;display:flex;align-items:center;justify-content:center;position:relative;background:radial-gradient(circle,rgba(185,111,88,0.18),transparent 66%);}
.bc-hero-art img{width:100%;max-width:300px;height:auto;object-fit:contain;filter:drop-shadow(0 0 28px rgba(185,111,88,0.45));position:relative;}
.bc-facts{display:flex;gap:14px 26px;flex-wrap:wrap;font-size:13.5px;}

/* charts */
.bc-charts{display:grid;grid-template-columns:1fr 1fr;gap:22px;}
.bc-key{display:flex;gap:16px;justify-content:center;flex-wrap:wrap;margin-top:10px;font-size:12px;color:#805B58;}
.bc-key span{display:inline-flex;align-items:center;gap:6px;}
.bc-key i{width:10px;height:10px;border-radius:50%;display:inline-block;}

/* at-a-glance strip: hairline-divided columns, not boxes */
.bc-snap{display:grid;grid-template-columns:repeat(4,1fr);}
.bc-snap>div{padding:4px 18px;border-left:1px solid rgba(84,32,46,0.12);}
.bc-snap>div:first-child{border-left:0;padding-left:2px;}
.bc-snap .k{font-size:10.5px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#805B58;}
.bc-snap .v{font-family:Cinzel,Georgia,serif;font-size:19px;font-weight:600;color:#45232A;margin-top:5px;line-height:1.1;}
.bc-snap .vv{font-size:12.5px;color:#805B58;margin-top:3px;}

/* graha -> house rows, two columns of rows on wide screens */
.bc-graha-grid{display:grid;grid-template-columns:1fr 1fr;column-gap:44px;}
.bc-graha-row{display:grid;grid-template-columns:140px 1fr;gap:18px;padding:16px 0;border-bottom:1px solid rgba(84,32,46,0.12);}
.bc-graha-lead{display:flex;align-items:center;gap:11px;}
.bc-graha-sym{width:36px;height:36px;border-radius:50%;background:#FCEAE1;border:1px solid #EBCBBE;display:flex;align-items:center;justify-content:center;font-size:18px;color:#54202e;flex:0 0 auto;}
.bc-chip{display:inline-block;font-size:11px;font-weight:600;background:#FFF4EC;color:#722E40;border:1px solid #EBCBBE;border-radius:20px;padding:2px 10px;margin:0 5px 5px 0;}
.bc-pill{display:inline-block;font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.07em;padding:2px 7px;border-radius:5px;margin-left:8px;vertical-align:middle;color:#fff;}
.bc-pill--exalt{background:#2f7d4f;}
.bc-pill--debil{background:#a3472b;}
@media(max-width:900px){.bc-graha-grid{grid-template-columns:1fr;column-gap:0;}}
@media(max-width:560px){.bc-graha-row{grid-template-columns:1fr;gap:8px;}}

/* plain-words + any hairline-divided item list */
.bc-item{padding:15px 0;border-bottom:1px solid rgba(84,32,46,0.12);}
.bc-lab{display:inline-block;font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;padding:2px 7px;border-radius:5px;margin-right:8px;}
.bc-lab--chart{background:#54202e;color:#FCEAE1;}
.bc-lab--trad{background:#B96F58;color:#45232A;}

/* button */
.bc-btn{min-height:50px;border:none;border-radius:12px;padding:0 28px;font-family:'DM Sans',system-ui,sans-serif;font-weight:700;letter-spacing:0.06em;font-size:15px;color:#FCEAE1;background:#54202e;cursor:pointer;}
.bc-btn:hover{background:#722E40;}
.bc-btn-ghost{background:transparent;border:1px solid rgba(84,32,46,0.28);border-radius:40px;padding:12px 32px;color:#805B58;font-size:12.5px;letter-spacing:0.1em;text-transform:uppercase;cursor:pointer;}

/* chart-in-short three columns */
.bc-cols3{display:grid;grid-template-columns:repeat(3,1fr);}
.bc-cols3>div{padding:0 18px;border-left:1px solid rgba(84,32,46,0.12);}
.bc-cols3>div:first-child{border-left:0;padding-left:0;}

/* technical: panchang label/value grid + graha table */
.bc-pgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px 20px;margin:2px 0 18px;}
.bc-pgrid .k{font-size:10.5px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#805B58;}
.bc-pgrid .v{font-size:15px;color:#45232A;margin-top:2px;}
.bc-gt{width:100%;border-collapse:collapse;font-size:14px;}
.bc-gt th{text-align:left;color:#805B58;font-size:11.5px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;padding:7px 8px;border-bottom:1px solid rgba(84,32,46,0.22);}
.bc-gt td{padding:8px 8px;border-top:1px solid rgba(84,32,46,0.1);}

@media(max-width:700px){
  .bc-hero,.bc-charts{grid-template-columns:1fr;}
  .bc-hero{text-align:center;}
  .bc-hero-art{max-width:220px;margin:0 auto;}
  .bc-facts{justify-content:center;}
  .bc-snap,.bc-cols3,.bc-pgrid{grid-template-columns:1fr 1fr;}
  .bc-snap>div,.bc-cols3>div{border-left:0;padding-left:2px;}
}

/* profile-zone layout helpers (used only by SunSignLifePathCards / LifeAreaInsights) */
.bcp-two{display:grid;grid-template-columns:1fr 1fr;gap:18px;}
.bcp-chip{display:inline-block;padding:6px 14px;border:1px solid rgba(185,111,88,0.35);border-radius:20px;font-size:14px;color:#45232a;background:rgba(185,111,88,0.08);margin:0 8px 8px 0;}
.bcp-tabs{display:flex;gap:8px;border-bottom:1px solid rgba(84,32,46,0.22);margin-bottom:24px;flex-wrap:wrap;}
.bcp-insight{display:grid;grid-template-columns:200px 1.6fr 1fr;gap:28px;align-items:start;}
.r-hcard{transition:transform .2s ease,border-color .2s ease;}
.r-hcard:hover{transform:translateY(-3px);border-color:rgba(84,32,46,0.4)!important;}
@media(max-width:900px){.bcp-two{grid-template-columns:1fr;}.bcp-insight{grid-template-columns:1fr;}.bcp-insight>div:first-child{margin:0 auto;}}

@keyframes rfade-up{from{opacity:0;transform:translateY(16px);}to{opacity:1;transform:translateY(0);}}
.r-sec{animation:rfade-up .6s ease-out both;}
@media(prefers-reduced-motion:reduce){.r-sec{animation:none;}}
`;

/** Injects the results-view stylesheet into document.head once (safe to call repeatedly). */
export function injectResultsCss(): void {
  if (typeof document === "undefined") return;
  const existing = document.getElementById(STYLE_ID);
  if (existing) {
    existing.textContent = resultsCss;
    return;
  }
  const el = document.createElement("style");
  el.id = STYLE_ID;
  el.textContent = resultsCss;
  document.head.appendChild(el);
}
