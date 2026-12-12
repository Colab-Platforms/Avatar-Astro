import { useId } from "react";
import { FEATURES } from "@/data/featureCatalog";

// Numbers sit on the outer orbit (angle in degrees, 0 = right, clockwise).
const NUMBERS: [string, number][] = [
  ["1", -62],
  ["3", 18],
  ["6", 118],
  ["9", 208],
];
const ORBIT = { cx: 180, cy: 142, r: 104 };
const at = (deg: number, r = ORBIT.r) => {
  const a = (deg * Math.PI) / 180;
  return [ORBIT.cx + r * Math.cos(a), ORBIT.cy + r * Math.sin(a)] as const;
};
const STARS: [number, number, number][] = [
  [42, 46, 4],
  [318, 62, 5],
  [330, 238, 3.5],
  [36, 232, 3.5],
];
const CONSTELLATION: [number, number][] = [
  [274, 30],
  [296, 44],
  [318, 36],
  [332, 56],
];
const sparkle = (x: number, y: number, s: number) => {
  const k = s * 0.2;
  return `M${x} ${y - s}C${x + k} ${y - k} ${x + k} ${y - k} ${x + s} ${y}C${x + k} ${y + k} ${x + k} ${y + k} ${x} ${y + s}C${x - k} ${y + k} ${x - k} ${y + k} ${x - s} ${y}C${x - k} ${y - k} ${x - k} ${y - k} ${x} ${y - s}Z`;
};

/**
 * Visual introduction for the About Namank Jyotish section: a gold medallion with fine orbits, the numbers 1, 3, 6
 * and 9 placed on the orbit, and a small constellation. Static by design (no distracting motion). The caption uses
 * the page's existing subtitle; the tag names the two systems the tool actually uses.
 */
export default function NamankVisualCard() {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `nvc-${n}-${uid}`;

  return (
    <figure className="overflow-hidden rounded-3xl border border-[#B96F58]/30 bg-gradient-to-br from-[#FFF8F3] via-[#FCEAE1] to-[#F5DCD0] p-4 shadow-[0_14px_34px_-22px_rgba(84,35,15,0.45)] sm:p-5">
      <svg viewBox="0 0 360 284" className="h-auto w-full" role="img" aria-label="Numerology numbers 1, 3, 6 and 9 on a golden orbit around a medallion">
        <defs>
          <radialGradient id={g("halo")} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#D9A38F" stopOpacity="0.35" />
            <stop offset="1" stopColor="#D9A38F" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={g("gold")} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F5DCD0" />
            <stop offset="0.5" stopColor="#B96F58" />
            <stop offset="1" stopColor="#8E4F43" />
          </linearGradient>
        </defs>

        <circle cx={ORBIT.cx} cy={ORBIT.cy} r="128" fill={`url(#${g("halo")})`} />
        {/* fine orbits */}
        <circle cx={ORBIT.cx} cy={ORBIT.cy} r={ORBIT.r} fill="none" stroke="#B96F58" strokeOpacity="0.55" strokeWidth="0.9" />
        <circle cx={ORBIT.cx} cy={ORBIT.cy} r="72" fill="none" stroke="#B96F58" strokeOpacity="0.45" strokeWidth="0.8" strokeDasharray="1.5 6" strokeLinecap="round" />
        <ellipse cx={ORBIT.cx} cy={ORBIT.cy} rx="150" ry="46" transform={`rotate(-16 ${ORBIT.cx} ${ORBIT.cy})`} fill="none" stroke="#B96F58" strokeOpacity="0.3" strokeWidth="0.8" />

        {/* constellation */}
        <polyline points={CONSTELLATION.map((p) => p.join(",")).join(" ")} fill="none" stroke="#B96F58" strokeOpacity="0.7" strokeWidth="0.8" />
        {CONSTELLATION.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="2.2" fill="#D9A38F" stroke="#8E4F43" strokeWidth="0.6" />
        ))}
        {STARS.map(([x, y, s]) => (
          <path key={`${x}-${y}`} d={sparkle(x, y, s)} fill="#B96F58" fillOpacity="0.8" />
        ))}

        {/* medallion */}
        <circle cx={ORBIT.cx} cy={ORBIT.cy} r="44" fill={`url(#${g("gold")})`} />
        <circle cx={ORBIT.cx} cy={ORBIT.cy} r="38" fill="#FFF4EC" stroke="#8E4F43" strokeOpacity="0.6" strokeWidth="1" />
        <text x={ORBIT.cx} y={ORBIT.cy + 8} textAnchor="middle" fontFamily="'Noto Serif Devanagari', 'Cinzel', serif" fontSize="23" fontWeight="600" fill="#54202E">
          नाम
        </text>

        {/* numbers on the orbit */}
        {NUMBERS.map(([n, deg]) => {
          const [x, y] = at(deg);
          return (
            <g key={n}>
              <circle cx={x} cy={y} r="17" fill="#FFF8F3" stroke={`url(#${g("gold")})`} strokeWidth="1.6" />
              <text x={x} y={y + 6.5} textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontSize="18" fontWeight="700" fill="#54202E">
                {n}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 text-center">
        <span className="inline-block rounded-full border border-[#B96F58]/45 bg-[#FFF8F3] px-3 py-0.5 text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#8E4F43]">
          Chaldean &amp; Pythagorean
        </span>
        <p className="mx-auto mt-2 max-w-sm text-[14.5px] leading-relaxed text-[#805B58]">{FEATURES.numerology.subtitle}</p>
      </figcaption>
    </figure>
  );
}
