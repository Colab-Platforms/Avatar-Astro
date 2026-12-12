const STYLE_ID = "kundali-results-css";

export const resultsCss = `
.bcp-hero{display:grid;grid-template-columns:1.3fr 1fr;gap:48px;align-items:center;margin-bottom:24px;padding-top:20px;}
.bcp-hero-art{display:flex;align-items:center;justify-content:center;position:relative;}
.bcp-hero-art img{width:100%;max-width:380px;height:auto;object-fit:contain;filter:drop-shadow(0 0 40px rgba(255,126,71,0.4));}
.bcp-facts{display:flex;gap:24px;flex-wrap:wrap;}
.bcp-two{display:grid;grid-template-columns:1fr 1fr;gap:24px;}
.bcp-tabs{display:flex;gap:8px;border-bottom:1px solid rgba(84, 32, 46,0.28);margin-bottom:28px;flex-wrap:wrap;}
.bcp-insight{display:grid;grid-template-columns:200px 1.6fr 1fr;gap:32px;align-items:start;}
.bcp-chip{display:inline-block;padding:6px 14px;border:1px solid rgba(255,126,71,0.35);border-radius:20px;font-size:14px;color:#45232a;background:rgba(255,126,71,0.06);margin:0 8px 8px 0;}
@keyframes rfade-up{from{opacity:0;transform:translateY(16px);}to{opacity:1;transform:translateY(0);}}
.r-sec{animation:rfade-up .6s ease-out both;}
.r-hcard{transition:transform .2s ease,border-color .2s ease;}
.r-hcard:hover{transform:translateY(-4px);border-color:rgba(84, 32, 46,0.45)!important;}
@keyframes energy-glow-pulse{0%,100%{opacity:0.98;}50%{opacity:1;filter:brightness(1.02);}}
.energy-badge{animation:energy-glow-pulse 3.5s ease-in-out infinite;}
@media(max-width:900px){.bcp-hero{grid-template-columns:1fr;gap:24px;text-align:center}.bcp-facts{justify-content:center}.bcp-insight{grid-template-columns:1fr}.bcp-insight>div:first-child{margin:0 auto}}
@media(max-width:700px){.bcp-two{grid-template-columns:1fr}}
`;

/** Injects the results-view stylesheet into document.head once (safe to call repeatedly). */
export function injectResultsCss(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;
  const el = document.createElement("style");
  el.id = STYLE_ID;
  el.textContent = resultsCss;
  document.head.appendChild(el);
}
