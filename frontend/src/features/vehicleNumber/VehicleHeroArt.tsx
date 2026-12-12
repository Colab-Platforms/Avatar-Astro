import { useId } from "react";

/**
 * Hero artwork for Lucky Vehicle Number: a burgundy car above its registration plate, under a faint zodiac arc.
 * Transparent background (the page shows through), rose-gold palette, no photo and no dark panel. Purely decorative
 * apart from the accessible label. The few animated parts (twinkling sparkles, a slow shimmer on the plate) are
 * CSS-only and switched off for reduced motion (see vehicle.css).
 */
const star = (x: number, y: number, r: number) =>
  `M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28}L${x + r} ${y}L${x + r * 0.28} ${y + r * 0.28}L${x} ${y + r}L${x - r * 0.28} ${y + r * 0.28}L${x - r} ${y}L${x - r * 0.28} ${y - r * 0.28}Z`;

const SPARKLES: [number, number, number][] = [[58, 96, 9], [504, 78, 11], [532, 210, 6], [30, 214, 6], [286, 14, 6], [118, 30, 5], [452, 30, 5]];

export default function VehicleHeroArt({ label, className = "" }: { label: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  const g = (n: string) => `${n}-${id}`;
  const polar = (deg: number, r: number) => [280 + r * Math.cos((deg * Math.PI) / 180), 200 + r * Math.sin((deg * Math.PI) / 180)];
  const ticks = Array.from({ length: 36 }, (_, i) => {
    const long = i % 3 === 0;
    const [x1, y1] = polar(i * 10, long ? 150 : 156);
    const [x2, y2] = polar(i * 10, 164);
    return [x1, y1, x2, y2];
  });
  const digits = Array.from({ length: 9 }, (_, i) => ({ n: i + 1, p: polar(-205 + i * 28.1, 136) }));
  return (
    <svg role="img" aria-label={label} viewBox="0 0 560 360" className={`veh-art h-auto w-full ${className}`} fill="none">
      <defs>
        <radialGradient id={g("glow")} cx="50%" cy="62%" r="55%">
          <stop offset="0" stopColor="#F5DCD0" stopOpacity="0.95" />
          <stop offset="0.6" stopColor="#F5DCD0" stopOpacity="0.35" />
          <stop offset="1" stopColor="#F5DCD0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g("ring")} gradientUnits="userSpaceOnUse" x1="0" y1="32" x2="0" y2="360">
          <stop offset="0" stopColor="#D9A38F" />
          <stop offset="0.6" stopColor="#D9A38F" stopOpacity="0.75" />
          <stop offset="1" stopColor="#D9A38F" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={g("body")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8A3A4E" />
          <stop offset="0.55" stopColor="#722E40" />
          <stop offset="1" stopColor="#54202E" />
        </linearGradient>
        <linearGradient id={g("glass")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFF4EC" />
          <stop offset="1" stopColor="#F5DCD0" />
        </linearGradient>
        <linearGradient id={g("gold")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#EBCB8A" />
          <stop offset="1" stopColor="#B96F58" />
        </linearGradient>
        <linearGradient id={g("sheen")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.6" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={g("plate")}><rect x="206" y="268" width="148" height="52" rx="9" /></clipPath>
      </defs>

      <ellipse cx="280" cy="214" rx="272" ry="140" fill={`url(#${g("glow")})`} />

      {/* zodiac circle: strongest at the top, fading out toward the road; numerals 1 to 9 around it */}
      <g stroke={`url(#${g("ring")})`} strokeWidth="1.3">
        <circle cx="280" cy="200" r="168" />
        <circle cx="280" cy="200" r="146" strokeDasharray="2 6" />
        <circle cx="280" cy="200" r="122" />
      </g>
      <g stroke={`url(#${g("ring")})`} strokeWidth="1.1" opacity="0.8">
        {ticks.map((t, i) => <line key={i} x1={t[0]} y1={t[1]} x2={t[2]} y2={t[3]} />)}
      </g>
      <g fill="#B96F58" fontSize="11" fontWeight="600" textAnchor="middle" dominantBaseline="central" style={{ fontFamily: "Cinzel, Georgia, serif" }} opacity="0.85">
        {digits.map((d) => <text key={d.n} x={d.p[0]} y={d.p[1]}>{d.n}</text>)}
      </g>

      {/* car */}
      <ellipse cx="280" cy="258" rx="196" ry="9" fill="#54202E" opacity="0.14" />
      <g>
        <path
          d="M82 238V204Q82 190 98 186L150 178Q176 128 226 120H338Q388 122 412 170L462 180Q482 185 482 206V238Z"
          fill={`url(#${g("body")})`}
          stroke="#B96F58"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* roof highlight and shoulder line */}
        <path d="M232 124H336Q382 126 404 168" stroke="#D9A38F" strokeWidth="1.4" opacity="0.6" strokeLinecap="round" />
        <path d="M96 196H470" stroke="#D9A38F" strokeWidth="1" opacity="0.35" />
        {/* windows */}
        <path d="M176 172Q196 136 232 132H282V172Z" fill={`url(#${g("glass")})`} stroke="#B96F58" strokeWidth="1.2" />
        <path d="M294 132H336Q366 136 384 172H294Z" fill={`url(#${g("glass")})`} stroke="#B96F58" strokeWidth="1.2" />
        <path d="M200 160L224 140M312 160L332 142" stroke="#fff" strokeWidth="2" opacity="0.7" strokeLinecap="round" />
        {/* door, handle, lights */}
        <path d="M288 134V226" stroke="#54202E" strokeWidth="1.3" opacity="0.7" />
        <rect x="262" y="186" width="20" height="5" rx="2.5" fill={`url(#${g("gold")})`} />
        <rect x="456" y="196" width="22" height="9" rx="4.5" fill="#EBCB8A" />
        <rect x="84" y="196" width="14" height="9" rx="4.5" fill="#D9715A" />
        <path d="M82 226H482" stroke="#54202E" strokeWidth="1.2" opacity="0.5" />
        {/* wheels */}
        {[158, 408].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="238" r="36" fill="#3A1420" />
            <circle cx={cx} cy="238" r="22" fill={`url(#${g("gold")})`} stroke="#FFF4EC" strokeWidth="1.5" />
            <circle cx={cx} cy="238" r="6" fill="#FFF4EC" />
            {[0, 72, 144, 216, 288].map((a) => (
              <line key={a} x1={cx} y1="238" x2={cx + 18 * Math.cos((a * Math.PI) / 180)} y2={238 + 18 * Math.sin((a * Math.PI) / 180)} stroke="#54202E" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
            ))}
          </g>
        ))}
      </g>

      {/* registration plate */}
      <g>
        <rect x="206" y="268" width="148" height="52" rx="9" fill="#FFF8F3" stroke="#54202E" strokeWidth="2.2" />
        <rect x="212" y="274" width="136" height="40" rx="6" stroke="#D9A38F" strokeWidth="1" />
        <text x="280" y="304" textAnchor="middle" fontSize="30" fontWeight="700" letterSpacing="4" fill="#54202E" style={{ fontFamily: "Cinzel, Georgia, serif" }}>0007</text>
        <g clipPath={`url(#${g("plate")})`}>
          <rect className="veh-sheen" x="241" y="262" width="60" height="64" fill={`url(#${g("sheen")})`} />
        </g>
      </g>

      <text x="280" y="342" textAnchor="middle" fontSize="12" letterSpacing="2" fill="#805B58" style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>0 + 0 + 0 + 7 = 7</text>

      {/* sparkles */}
      {SPARKLES.map(([x, y, r], i) => (
        <path key={i} className="veh-spark" style={{ animationDelay: `${i * 0.7}s` }} d={star(x, y, r)} fill={i % 2 ? "#D9A38F" : "#C9963F"} />
      ))}
    </svg>
  );
}
