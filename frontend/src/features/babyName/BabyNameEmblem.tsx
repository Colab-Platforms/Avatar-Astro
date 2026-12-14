import { useId } from "react";

/**
 * Baby Name Jyotish emblem: a sleeping baby resting in a metallic champagne-gold crescent, with a Krittika-style
 * constellation, a few stars and a slowly turning orbit. Pure SVG + CSS on a transparent background.
 *
 * Sequence on mount (plays once, then everything settles into gentle loops, so there is never a reset or jump):
 *  1. the crescent outline draws itself, its gold fills in, and a soft shimmer passes over it;
 *  2. the baby fades in, then breathes;
 *  3. stars appear one by one, then twinkle at different speeds;
 *  4. constellation lines draw and the dots light in sequence, then pulse in sequence;
 *  5. the orbit turns slowly with one small gold particle travelling round it.
 * Under prefers-reduced-motion everything is shown complete and still.
 */

// Crescent = circle C1 (200,200 r120) minus circle C2 (236,174 r104). These are the two exact intersection points,
// so the outline below has the same precise, symmetrical curves as the filled shape.
const A = "190.74 80.37";
const B = "310.66 246.39";
const CRESCENT = `M${A}A120 120 0 1 0 ${B}A104 104 0 1 1 ${A}Z`;

const DOTS: [number, number][] = [
  [262, 108],
  [290, 127],
  [316, 114],
  [337, 143],
  [308, 160],
  [280, 149],
];
const LINKS: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 1],
];
// x, y, size, twinkle period (s): varied periods give varied, unsynchronised brightness.
const STARS: [number, number, number, number][] = [
  [116, 100, 7, 3.4],
  [176, 66, 5, 4.6],
  [336, 266, 6.5, 3.9],
  [88, 250, 5, 5.2],
  [356, 204, 4.5, 4.2],
  [228, 340, 4.5, 5.6],
];

const sparkle = (x: number, y: number, s: number) => {
  const k = s * 0.18;
  return `M${x} ${y - s}C${x + k} ${y - k} ${x + k} ${y - k} ${x + s} ${y}C${x + k} ${y + k} ${x + k} ${y + k} ${x} ${y + s}C${x - k} ${y + k} ${x - k} ${y + k} ${x - s} ${y}C${x - k} ${y - k} ${x - k} ${y - k} ${x} ${y - s}Z`;
};

const CSS = `
.bne svg, .bne { overflow: visible; }
/* 1. moon: outline draws, gold fills, shimmer passes (first pass at 1.6s, then every 7s) */
.bne-moon-line { stroke-dasharray: 1000; stroke-dashoffset: 1000; animation: bne-draw 1.6s cubic-bezier(.45,.05,.25,1) .1s forwards; }
@keyframes bne-draw { to { stroke-dashoffset: 0; } }
.bne-moon-fill { opacity: 0; animation: bne-fade .9s ease-out 1s forwards; }
.bne-shimmer { animation: bne-shimmer 7s ease-in-out 1.6s infinite; transform: translateX(-260px) rotate(18deg); transform-box: view-box; }
@keyframes bne-shimmer { 0% { transform: translateX(-260px) rotate(18deg); } 28%, 100% { transform: translateX(260px) rotate(18deg); } }
/* 2. baby */
.bne-baby { opacity: 0; animation: bne-fade 1s ease-out 1.5s forwards, bne-float 5.6s ease-in-out 2.5s infinite; }
.bne-breath { animation: bne-breathe 5.6s ease-in-out 2.5s infinite; transform-box: fill-box; transform-origin: 50% 90%; }
@keyframes bne-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2.2px); } }
@keyframes bne-breathe { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.022, 1.03); } }
/* 3. stars */
.bne-star { opacity: 0; transform-box: fill-box; transform-origin: center; }
@keyframes bne-twinkle { 0%, 100% { opacity: .45; transform: scale(.82); } 50% { opacity: 1; transform: scale(1); } }
/* 4. constellation */
.bne-link { stroke-dasharray: 1; stroke-dashoffset: 1; }
@keyframes bne-line { to { stroke-dashoffset: 0; } }
.bne-dot { opacity: 0; }
@keyframes bne-dot-on { to { opacity: 1; } }
@keyframes bne-pulse { 0%, 100% { fill: #E5C477; } 14% { fill: #FFF1C9; } 30% { fill: #E5C477; } }
/* 5. orbit */
.bne-orbit { animation: bne-spin 90s linear infinite; transform-origin: 200px 200px; }
.bne-particle { animation: bne-spin 12s linear infinite; transform-origin: 200px 200px; }
@keyframes bne-spin { to { transform: rotate(360deg); } }
.bne-orbits { opacity: 0; animation: bne-fade 1.2s ease-out .3s forwards; }
@keyframes bne-fade { to { opacity: 1; } }

@media (prefers-reduced-motion: reduce) {
  .bne * { animation: none !important; }
  .bne-moon-line, .bne-link { stroke-dashoffset: 0; }
  .bne-moon-fill, .bne-baby, .bne-star, .bne-dot, .bne-orbits { opacity: 1; }
  .bne-shimmer { display: none; }
}
`;

export default function BabyNameEmblem({ label, className = "" }: { label: string; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const id = (n: string) => `bne-${n}-${uid}`;
  const url = (n: string) => `url(#${id(n)})`;

  return (
    <svg viewBox="0 0 400 400" role="img" aria-label={label} className={`bne ${className}`} xmlns="http://www.w3.org/2000/svg">
      <style>{CSS}</style>
      <defs>
        {/* Metallic champagne gold: light top-left, rich mid, deeper lower-right. */}
        <linearGradient id={id("gold")} x1="0.12" y1="0.08" x2="0.86" y2="0.96">
          <stop offset="0" stopColor="#F6E3A8" />
          <stop offset="0.32" stopColor="#E5C477" />
          <stop offset="0.68" stopColor="#C69A4A" />
          <stop offset="1" stopColor="#9A6B28" />
        </linearGradient>
        {/* Depth: a soft shade along the inner edge of the crescent. */}
        <radialGradient id={id("shade")} cx="236" cy="174" r="150" gradientUnits="userSpaceOnUse">
          <stop offset="0.66" stopColor="#54202E" stopOpacity="0.28" />
          <stop offset="0.8" stopColor="#54202E" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("edge")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF4D2" />
          <stop offset="0.5" stopColor="#D9B064" />
          <stop offset="1" stopColor="#7E5520" />
        </linearGradient>
        <linearGradient id={id("sheen")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="0.5" stopColor="#FFF8E2" stopOpacity="0.75" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id("ivory")} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFF8F3" />
          <stop offset="1" stopColor="#F5DCD0" />
        </radialGradient>
        <radialGradient id={id("blanket")} cx="0.35" cy="0.25" r="0.9">
          <stop offset="0" stopColor="#FFF9EE" />
          <stop offset="1" stopColor="#F5DCD0" />
        </radialGradient>
        <radialGradient id={id("glow")}>
          <stop offset="0" stopColor="#FFF3CC" />
          <stop offset="0.45" stopColor="#E5C477" stopOpacity="0.9" />
          <stop offset="1" stopColor="#E5C477" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id("moon")}>
          <path d={CRESCENT} />
        </clipPath>
      </defs>

      {/* 5. Orbit: a fine dashed ring turning very slowly, a fainter tilted ring, and one travelling particle. */}
      <g className="bne-orbits">
        <g className="bne-orbit">
          <circle cx="200" cy="200" r="170" fill="none" stroke="#C69A4A" strokeOpacity="0.55" strokeWidth="0.9" strokeDasharray="1.5 7" strokeLinecap="round" />
        </g>
        <ellipse cx="200" cy="200" rx="188" ry="58" transform="rotate(-18 200 200)" fill="none" stroke="#C69A4A" strokeOpacity="0.32" strokeWidth="0.8" />
        <g className="bne-particle">
          <circle cx="200" cy="30" r="7" fill={url("glow")} />
          <circle cx="200" cy="30" r="2.2" fill="#FFF1C9" stroke="#C69A4A" strokeWidth="0.5" />
        </g>
      </g>

      {/* 4. Constellation: thin, sharp lines that draw in, dots that light in sequence. */}
      <g stroke="#C69A4A" strokeWidth="0.85" strokeLinecap="round" fill="none">
        {LINKS.map(([a, b], i) => (
          <line
            key={`${a}-${b}`}
            className="bne-link"
            pathLength={1}
            style={{ animation: `bne-line .5s ease-out ${2.3 + i * 0.22}s forwards` }}
            x1={DOTS[a][0]}
            y1={DOTS[a][1]}
            x2={DOTS[b][0]}
            y2={DOTS[b][1]}
          />
        ))}
      </g>
      {DOTS.map(([x, y], i) => (
        <circle
          key={`${x}-${y}`}
          className="bne-dot"
          style={{ animation: `bne-dot-on .35s ease-out ${2.2 + i * 0.22}s forwards, bne-pulse 6s ease-in-out ${3.8 + i * 0.5}s infinite` }}
          cx={x}
          cy={y}
          r={i === 1 ? 3.4 : 2.8}
          fill="#E5C477"
          stroke="#8A5E22"
          strokeWidth="0.7"
        />
      ))}

      {/* 3. Stars */}
      {STARS.map(([x, y, s, period], i) => (
        <path
          key={`${x}-${y}`}
          className="bne-star"
          style={{ animation: `bne-dot-on .6s ease-out ${1.8 + i * 0.18}s forwards, bne-twinkle ${period}s ease-in-out ${2.6 + i * 0.3}s infinite` }}
          d={sparkle(x, y, s)}
          fill="#D6AE5E"
        />
      ))}

      {/* 1. Crescent: gold fill with an inner-edge shade, a highlight edge, a drawn outline and a passing shimmer. */}
      <g className="bne-moon-fill">
        <path d={CRESCENT} fill={url("gold")} />
        <path d={CRESCENT} fill={url("shade")} />
        <g clipPath={url("moon")}>
          <rect className="bne-shimmer" x="160" y="-20" width="70" height="440" fill={url("sheen")} />
        </g>
      </g>
      <path className="bne-moon-line" d={CRESCENT} pathLength={1000} fill="none" stroke={url("edge")} strokeWidth="1.8" strokeLinejoin="round" />

      {/* 2. Sleeping baby, resting along the inner curve of the moon */}
      <ellipse cx="216" cy="273" rx="60" ry="6" fill="#54202E" fillOpacity="0.18" className="bne-baby" />
      <g className="bne-baby" strokeLinecap="round" strokeLinejoin="round">
        {/* swaddle */}
        <g className="bne-breath">
          <path
            d="M178 236C198 219 240 223 260 238C275 249 280 262 270 271C251 279 213 279 190 269C176 262 172 248 178 236Z"
            fill={url("blanket")}
            stroke="#54202E"
            strokeOpacity="0.82"
            strokeWidth="1.5"
          />
          {/* folds */}
          <path d="M197 240C212 252 236 258 257 254" fill="none" stroke="#B88A3E" strokeWidth="1.2" />
          <path d="M193 256C212 265 238 269 262 265" fill="none" stroke="#B88A3E" strokeWidth="1.1" strokeOpacity="0.85" />
          {/* gold trim along the top edge */}
          <path d="M184 238C201 226 236 228 254 240" fill="none" stroke="#C69A4A" strokeWidth="2.2" strokeOpacity="0.9" />
          {/* a tiny embroidered star */}
          <path d={sparkle(238, 262, 4)} fill="#C69A4A" />
        </g>
        {/* head */}
        <circle cx="163" cy="225" r="19.5" fill={url("ivory")} stroke="#54202E" strokeOpacity="0.82" strokeWidth="1.5" />
        {/* ear */}
        <path d="M150 226C147 224 146 230 150 231" fill="none" stroke="#54202E" strokeOpacity="0.55" strokeWidth="1.1" />
        {/* hair: a soft curl and a wisp */}
        <path d="M157 207C161 201 170 201 172 207C173 211 168 213 166 210" fill="none" stroke="#54202E" strokeWidth="1.4" />
        <path d="M149 214C152 209 157 206 161 206" fill="none" stroke="#54202E" strokeOpacity="0.6" strokeWidth="1.1" />
        {/* closed eye with lashes */}
        <path d="M164 227.5C167 231 172 231 175 227.5" fill="none" stroke="#54202E" strokeWidth="1.5" />
        <path d="M166 230.5L165 233M169.5 231.6L169.3 234.2M173 230.6L174 233" fill="none" stroke="#54202E" strokeWidth="0.8" strokeOpacity="0.8" />
        {/* nose and a small contented mouth */}
        <path d="M178.5 230.5C180 232 180 233.5 178.6 234.4" fill="none" stroke="#54202E" strokeOpacity="0.55" strokeWidth="1" />
        <path d="M174 238.5C175.6 239.6 177.4 239.5 178.6 238.2" fill="none" stroke="#54202E" strokeOpacity="0.75" strokeWidth="1.1" />
        {/* cheek */}
        <circle cx="170" cy="235.5" r="4" fill="#E7A98C" fillOpacity="0.55" />
        {/* hand under the chin */}
        <path d="M181 244C180 238 187 236 190 240C192 243 190 247 186 247C183.5 247 181.5 246 181 244Z" fill={url("ivory")} stroke="#54202E" strokeOpacity="0.8" strokeWidth="1.2" />
      </g>
    </svg>
  );
}
