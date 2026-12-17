import { useId } from "react";
import "./kundaliArt.css";

/**
 * Janma Kundali illustration: a traditional North Indian birth-chart (square with its two diagonals and the inner diamond,
 * twelve houses) inside a champagne-gold zodiac wheel. It is decorative and illustrative only: it shows the layout of a
 * chart, not anyone's data. Transparent background; burgundy, gold and warm cream only.
 *
 * Animation (CSS, transform/opacity only; all of it off for reduced motion): the outer zodiac ring turns very slowly with
 * its sign symbols kept upright, the nine graha beads drift the other way, a soft highlight travels round the ring,
 * a golden glow breathes and a few stars twinkle.
 */
const GOLD = "#C69A4A";
const SOFT = "#E5C477";
const COPPER = "#B96F58";
const BURGUNDY = "#54202E";
const PEARL = "#FFF4EC";
const BLUSH = "#F5DCD0";

const C = 260; // centre
const S = 132; // half side of the chart square

const polar = (deg: number, r: number): [number, number] => [C + r * Math.cos((deg * Math.PI) / 180), C + r * Math.sin((deg * Math.PI) / 180)];
const star = (x: number, y: number, r: number) =>
  `M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28}L${x + r} ${y}L${x + r * 0.28} ${y + r * 0.28}L${x} ${y + r}L${x - r * 0.28} ${y + r * 0.28}L${x - r} ${y}L${x - r * 0.28} ${y - r * 0.28}Z`;

// text-style symbols (the variation selector keeps them from turning into colour emoji)
const SIGNS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"].map((g) => g + "︎");
const GRAHAS = ["☉", "☽", "♂", "☿", "♃", "♀", "♄", "☊", "☋"].map((g) => g + "︎"); // Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, Ketu
const SYMBOL_FONT = "'Segoe UI Symbol','Apple Symbols','Noto Sans Symbols','DejaVu Sans',serif";

const RING_TICKS = Array.from({ length: 96 }, (_, i) => {
  const long = i % 8 === 0;
  const [x1, y1] = polar(i * 3.75, long ? 234 : 238);
  const [x2, y2] = polar(i * 3.75, 244);
  return { x1, y1, x2, y2, long };
});
const SIGN_POS = SIGNS.map((g, i) => ({ g, p: polar(-90 + 15 + i * 30, 221) }));
const SIGN_DIV = Array.from({ length: 12 }, (_, i) => {
  const [x1, y1] = polar(-90 + i * 30, 202);
  const [x2, y2] = polar(-90 + i * 30, 234);
  return { x1, y1, x2, y2 };
});
const GRAHA_POS = GRAHAS.map((g, i) => ({ g, p: polar(-90 + i * 40, 186) }));

// North Indian chart: house centres (counter-clockwise from the top kite), with the Lagna as house 1
const s = S;
const HOUSES: { n: number; x: number; y: number }[] = [
  { n: 1, x: 0, y: -0.5 * s }, { n: 2, x: -0.5 * s, y: -0.833 * s }, { n: 3, x: -0.833 * s, y: -0.5 * s },
  { n: 4, x: -0.5 * s, y: 0 }, { n: 5, x: -0.833 * s, y: 0.5 * s }, { n: 6, x: -0.5 * s, y: 0.833 * s },
  { n: 7, x: 0, y: 0.5 * s }, { n: 8, x: 0.5 * s, y: 0.833 * s }, { n: 9, x: 0.833 * s, y: 0.5 * s },
  { n: 10, x: 0.5 * s, y: 0 }, { n: 11, x: 0.833 * s, y: -0.5 * s }, { n: 12, x: 0.5 * s, y: -0.833 * s },
];
const SPARKLES: [number, number, number][] = [[40, 90, 7], [488, 70, 9], [30, 330, 5], [500, 300, 6], [120, 24, 4], [430, 480, 5], [70, 470, 4], [262, 8, 4]];

export default function KundaliArt({ label, className = "" }: { label: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  const u = (n: string) => `url(#${n}-${id})`;
  return (
    <svg role="img" aria-label={label} viewBox="0 0 520 520" className={`ka h-auto w-full ${className}`} fill="none">
      <defs>
        <radialGradient id={`halo-${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={SOFT} stopOpacity="0.5" />
          <stop offset="0.6" stopColor={SOFT} stopOpacity="0.14" />
          <stop offset="1" stopColor={SOFT} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`bg-${id}`} cx="50%" cy="50%" r="55%">
          <stop offset="0" stopColor={PEARL} stopOpacity="0.95" />
          <stop offset="0.75" stopColor={BLUSH} stopOpacity="0.35" />
          <stop offset="1" stopColor={BLUSH} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`face-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={PEARL} stopOpacity="0.96" />
          <stop offset="1" stopColor={BLUSH} stopOpacity="0.9" />
        </linearGradient>
      </defs>

      <circle cx={C} cy={C} r="258" fill={u("bg")} />
      <circle className="ka-halo" cx={C} cy={C} r="250" fill={u("halo")} />

      {/* outer zodiac ring: turns very slowly; each sign symbol counter-rotates so it stays upright */}
      <g className="ka-ring" stroke={GOLD} strokeWidth="1">
        <circle cx={C} cy={C} r="248" strokeOpacity="0.85" />
        <circle cx={C} cy={C} r="234" strokeOpacity="0.5" />
        <circle cx={C} cy={C} r="202" strokeOpacity="0.6" />
        {RING_TICKS.map((t, i) => <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} strokeWidth={t.long ? 1.3 : 0.6} strokeOpacity={t.long ? 0.95 : 0.5} />)}
        {SIGN_DIV.map((t, i) => <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} strokeOpacity="0.55" />)}
        <g fill={BURGUNDY} stroke="none" fontSize="19" textAnchor="middle" dominantBaseline="central" style={{ fontFamily: SYMBOL_FONT }}>
          {SIGN_POS.map((s2, i) => (
            <g key={i} className="ka-up-ring"><text x={s2.p[0]} y={s2.p[1]} style={{ transformOrigin: `${s2.p[0]}px ${s2.p[1]}px` }} className="ka-glyph-ring">{s2.g}</text></g>
          ))}
        </g>
      </g>

      {/* a soft highlight travelling once round the ring */}
      <g className="ka-sweep">
        <circle cx={C} cy={C} r="248" stroke={SOFT} strokeWidth="2.4" strokeLinecap="round" strokeDasharray="90 1470" strokeOpacity="0.95" />
        <circle cx={C} cy={C} r="248" stroke="#fff" strokeWidth="0.9" strokeLinecap="round" strokeDasharray="30 1530" strokeDashoffset="-30" strokeOpacity="0.9" />
      </g>

      {/* the nine grahas as small beads drifting the other way, their symbols kept upright */}
      <g className="ka-orbit">
        {GRAHA_POS.map((p, i) => (
          <g key={i}>
            <circle cx={p.p[0]} cy={p.p[1]} r="13" fill={PEARL} fillOpacity="0.92" stroke={GOLD} strokeWidth="1" />
            <text x={p.p[0]} y={p.p[1] + 0.5} className="ka-glyph-orbit" style={{ transformOrigin: `${p.p[0]}px ${p.p[1]}px`, fontFamily: SYMBOL_FONT }} fill={COPPER} fontSize="15" textAnchor="middle" dominantBaseline="central">{p.g}</text>
          </g>
        ))}
      </g>
      <circle cx={C} cy={C} r="166" stroke={GOLD} strokeWidth="0.7" strokeOpacity="0.4" strokeDasharray="1.5 5" />

      {/* the chart: square, both diagonals and the inner diamond, twelve houses */}
      <g>
        <rect x={C - S} y={C - S} width={S * 2} height={S * 2} fill={u("face")} stroke={GOLD} strokeWidth="1.6" />
        <path d={`M${C - S} ${C - S}L${C + S} ${C + S}M${C + S} ${C - S}L${C - S} ${C + S}`} stroke={GOLD} strokeWidth="1.1" />
        <path d={`M${C} ${C - S}L${C + S} ${C}L${C} ${C + S}L${C - S} ${C}Z`} stroke={GOLD} strokeWidth="1.1" />
        <path d={`M${C} ${C - S}L${C + S / 2} ${C - S / 2}L${C} ${C}L${C - S / 2} ${C - S / 2}Z`} fill={SOFT} fillOpacity="0.28" />
        <rect x={C - S + 6} y={C - S + 6} width={S * 2 - 12} height={S * 2 - 12} stroke={GOLD} strokeWidth="0.6" strokeOpacity="0.5" />
        <g fill={BURGUNDY} fontSize="13" fontWeight="600" textAnchor="middle" dominantBaseline="central" style={{ fontFamily: "Cinzel, Georgia, serif" }}>
          {HOUSES.map((h) => <text key={h.n} x={C + h.x} y={C + h.y} fillOpacity={h.n === 1 ? 1 : 0.7}>{h.n}</text>)}
        </g>
        <circle cx={C} cy={C} r="5" fill={GOLD} />
        <circle cx={C} cy={C} r="11" stroke={GOLD} strokeWidth="0.8" strokeOpacity="0.6" />
      </g>

      {SPARKLES.map(([x, y, r], i) => <path key={i} className="ka-twinkle" style={{ animationDelay: `${i * 0.9}s` }} d={star(x, y, r)} fill={i % 2 ? "#D9A38F" : GOLD} />)}
    </svg>
  );
}
