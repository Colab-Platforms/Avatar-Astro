import { useId } from "react";
import { evaluateDigits } from "./vehicleNumerology";

/**
 * Vehicle numerology illustration: a burgundy luxury sedan in front of a delicate champagne-gold numerology mandala.
 *
 * Composition (viewBox 560 x 404): the car spans about 88% of the width and is the focal point. The mandala is a smaller
 * halo centred above the cabin, sized so all nine numerals sit clear of the roof line. The plate sits centred below the car.
 *
 * Layers are separate SVG groups animated independently with CSS transform / opacity only (vehicle.css):
 * outer ring (very slow turn), a golden highlight travelling round it, halo glow, orbiting particles, star twinkles, car (tiny float),
 * body sheen, rim light sweep, wheels (very slow turn) and the plate digits (sequential reveal).
 * The numerals never rotate; the one the calculation lands on glows once the plate has filled. The plate shows `plate`, the number the calculator produced. With no number yet it shows a finished, empty plate
 * (four small stars) rather than a sample number. All animation is CSS: nothing to clean up, and reduced motion turns it off.
 */
const BURGUNDY = "#54202E";
const WINE = "#722E40";
const COPPER = "#B96F58";
const GOLD = "#C69A4A";
const SOFT = "#E5C477";
const BLUSH = "#F5DCD0";
const PEARL = "#FFF4EC";
const DEEP = "#3E1622"; // the darkest shade of the burgundy, for tyres and shadow

// mandala centre
const MX = 280;
const MY = 102;

const polar = (cx: number, cy: number, deg: number, r: number): [number, number] => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)];
const star = (x: number, y: number, r: number) =>
  `M${x} ${y - r}L${x + r * 0.28} ${y - r * 0.28}L${x + r} ${y}L${x + r * 0.28} ${y + r * 0.28}L${x} ${y + r}L${x - r * 0.28} ${y + r * 0.28}L${x - r} ${y}L${x - r * 0.28} ${y - r * 0.28}Z`;

/** "2 + 7 + 6 + 3 = 18 → 9", from the same evaluation the results use. */
const workingText = (digits: string) => {
  const ev = evaluateDigits(digits);
  if (!ev) return "";
  const chain = ev.chain.length > 1 ? ` → ${ev.chain.slice(1).join(" → ")}` : "";
  return `${digits.split("").join(" + ")} = ${ev.total}${chain}`;
};

// ---- fixed geometry, computed once ----
// Wheel radii: outer ring 90, ticks 68-73, zodiac marks at 79, numeral ring 60 (markers of radius 9), inner rings 46 / 32 / 18.
const RING_TICKS = Array.from({ length: 72 }, (_, i) => {
  const long = i % 6 === 0;
  const [x1, y1] = polar(MX, MY, i * 5, long ? 68 : 70.5);
  const [x2, y2] = polar(MX, MY, i * 5, 73);
  return { x1, y1, x2, y2, long };
});
/** twelve small zodiac-inspired marks (geometric, one per sign) on the outer ring */
const ZODIAC = Array.from({ length: 12 }, (_, i) => ({ p: polar(MX, MY, i * 30 + 15, 80), kind: i % 4 }));
const markPath = (kind: number, [x, y]: [number, number]) => {
  switch (kind) {
    case 0: return `M${x - 3} ${y + 2.4}L${x} ${y - 3}L${x + 3} ${y + 2.4}Z`; // triangle up
    case 1: return `M${x} ${y - 3.2}L${x + 3} ${y}L${x} ${y + 3.2}L${x - 3} ${y}Z`; // diamond
    case 2: return `M${x - 3} ${y - 2.4}L${x + 3} ${y - 2.4}L${x} ${y + 3}Z`; // triangle down
    default: return `M${x - 3} ${y}A3 3 0 1 0 ${x + 3} ${y}A3 3 0 1 0 ${x - 3} ${y}Z`; // circle
  }
};
/** the nine numerals sit on one ring, 40 degrees apart, 1 at the top and counting clockwise, so the ring is evenly spaced and symmetric about the vertical axis */
const NUMERAL_R = 60;
const NUMERALS = Array.from({ length: 9 }, (_, i) => {
  const deg = -90 + i * 40;
  return { n: i + 1, deg, p: polar(MX, MY, deg, NUMERAL_R) };
});
/** a fine radial line from each numeral marker in towards the centre */
const SPOKES = NUMERALS.map((d) => {
  const [x1, y1] = polar(MX, MY, d.deg, NUMERAL_R - 9.5);
  const [x2, y2] = polar(MX, MY, d.deg, 18);
  return { x1, y1, x2, y2 };
});
/** the short radial markings between the numeral ring and the first inner ring */
const INNER_RADIALS = Array.from({ length: 72 }, (_, i) => {
  const [x1, y1] = polar(MX, MY, i * 5 + 2.5, 46);
  const [x2, y2] = polar(MX, MY, i * 5 + 2.5, i % 2 ? 48.5 : 50.5);
  return { x1, y1, x2, y2 };
});
/** a regular nine-sided figure joining the nine directions, with a smaller one inside it: stable inner geometry */
const nonagon = (r: number, rot: number) =>
  Array.from({ length: 9 }, (_, i) => polar(MX, MY, rot + i * 40, r))
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join("") + "Z";
const NONAGON_OUT = nonagon(38, -90);
const NONAGON_IN = nonagon(24, -70);
const PARTICLES = Array.from({ length: 10 }, (_, i) => {
  const [x, y] = polar(MX, MY, i * 36 + 12, 102 + (i % 3) * 4);
  return { x, y, r: 1.3 + (i % 3) * 0.45, d: (i * 0.9) % 6 };
});
const SPARKLES: [number, number, number][] = [[54, 62, 8], [508, 50, 10], [34, 150, 5], [528, 150, 5], [150, 22, 4], [412, 26, 4], [282, 6, 4]];

// ---- car ----
const BODY =
  "M38 304L36 268Q34 246 56 238Q100 232 152 233Q180 212 216 192Q238 181 262 180L330 180Q356 182 374 198Q392 214 406 234L408 236Q460 240 500 250Q522 256 525 272L523 294Q522 304 514 306L457.9 306A37 37 0 1 0 392.1 306L167.9 306A37 37 0 1 0 102.1 306L46 306Q38 306 38 304Z";
const WELL_R = "M102.1 306A37 37 0 1 1 167.9 306Z";
const WELL_F = "M392.1 306A37 37 0 1 1 457.9 306Z";
const WHEELS: { cx: number; delay: string }[] = [{ cx: 135, delay: "0s" }, { cx: 425, delay: "1.6s" }];
const WHEEL_Y = 289;
const WEDGES = [0, 1, 2, 3, 4].map((k) => {
  const a = 36 + k * 72;
  const [x1, y1] = polar(0, 0, a - 16, 8);
  const [x2, y2] = polar(0, 0, a - 13, 19.5);
  const [x3, y3] = polar(0, 0, a + 13, 19.5);
  const [x4, y4] = polar(0, 0, a + 16, 8);
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}A19.5 19.5 0 0 1 ${x3.toFixed(1)} ${y3.toFixed(1)}L${x4.toFixed(1)} ${y4.toFixed(1)}A8 8 0 0 0 ${x1.toFixed(1)} ${y1.toFixed(1)}Z`;
});

export default function VehicleHeroArt({ label, className = "", plate, example = false }: { label: string; className?: string; plate?: string; /** The plate shows a sample number, not a calculated one (landing page before any calculation). */ example?: boolean }) {
  const id = useId().replace(/:/g, "");
  const g = (n: string) => `${n}-${id}`;
  const u = (n: string) => `url(#${g(n)})`;

  const digits = (plate ?? "").slice(0, 8);
  const hasPlate = digits.length > 0;
  const slots = hasPlate ? digits.split("") : ["", "", "", ""];
  const step = 28;
  const plateW = Math.max(188, slots.length * step + 60);
  const plateX = 280 - plateW / 2;
  const working = hasPlate && /^\d+$/.test(digits) ? workingText(digits) : "";
  const evaluated = hasPlate && /^\d+$/.test(digits) ? evaluateDigits(digits) : null;
  const selected = evaluated ? evaluated.root : null; // the single digit the calculation lands on (11 reads as 2, and so on)
  const pickDelay = 0.4 + slots.length * 0.28;

  return (
    <svg role="img" aria-label={hasPlate ? `${label} ${example ? "(example) " : ""}${digits}` : label} viewBox="0 0 560 404" className={`veh-art va h-auto w-full ${className}`} fill="none">
      <defs>
        <radialGradient id={g("bg")} cx="50%" cy="46%" r="58%">
          <stop offset="0" stopColor={PEARL} stopOpacity="0.95" />
          <stop offset="0.7" stopColor={BLUSH} stopOpacity="0.4" />
          <stop offset="1" stopColor={BLUSH} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={g("halo")} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={SOFT} stopOpacity="0.5" />
          <stop offset="0.55" stopColor={SOFT} stopOpacity="0.15" />
          <stop offset="1" stopColor={SOFT} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g("body")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={WINE} />
          <stop offset="0.28" stopColor="#661F37" />
          <stop offset="0.5" stopColor={BURGUNDY} />
          <stop offset="1" stopColor={DEEP} />
        </linearGradient>
        <linearGradient id={g("glass")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8A4A5C" />
          <stop offset="0.5" stopColor={WINE} />
          <stop offset="1" stopColor={DEEP} />
        </linearGradient>
        <linearGradient id={g("sky")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={BLUSH} stopOpacity="0.7" />
          <stop offset="0.6" stopColor={BLUSH} stopOpacity="0.1" />
          <stop offset="1" stopColor={BLUSH} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={g("line")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={COPPER} stopOpacity="0.15" />
          <stop offset="0.35" stopColor="#E3A592" />
          <stop offset="0.75" stopColor={COPPER} />
          <stop offset="1" stopColor={COPPER} stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id={g("gold")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={SOFT} />
          <stop offset="0.5" stopColor={GOLD} />
          <stop offset="1" stopColor="#A87E36" />
        </linearGradient>
        <linearGradient id={g("sheen")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.3" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={g("lamp")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={PEARL} />
          <stop offset="1" stopColor={SOFT} />
        </linearGradient>
        <linearGradient id={g("tail")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={COPPER} />
          <stop offset="1" stopColor={WINE} />
        </linearGradient>
        <linearGradient id={g("plate")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={PEARL} />
          <stop offset="1" stopColor={BLUSH} />
        </linearGradient>
        <linearGradient id={g("ground")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={BURGUNDY} stopOpacity="0" />
          <stop offset="0.5" stopColor={BURGUNDY} stopOpacity="0.28" />
          <stop offset="1" stopColor={BURGUNDY} stopOpacity="0" />
        </linearGradient>
        <clipPath id={g("body-clip")}><path d={BODY} /></clipPath>
        <clipPath id={g("plate-clip")}><rect x={plateX} y="338" width={plateW} height="38" rx="7" /></clipPath>
        {WHEELS.map((w) => <clipPath key={w.cx} id={g(`rim-${w.cx}`)}><circle cx={w.cx} cy={WHEEL_Y} r="22" /></clipPath>)}
      </defs>

      {/* soft pearl glow, and golden light behind the mandala */}
      <ellipse cx="280" cy="190" rx="280" ry="190" fill={u("bg")} />
      <circle className="va-halo" cx={MX} cy={MY} r="132" fill={u("halo")} />

      {/* ---- mandala: delicate, behind the cabin ---- */}
      {/* outer ring turns very slowly: rings, ticks and the twelve zodiac-inspired marks */}
      <g className="va-ring" stroke={GOLD} strokeWidth="0.9">
        <circle cx={MX} cy={MY} r="90" strokeOpacity="0.8" />
        <circle cx={MX} cy={MY} r="85" strokeOpacity="0.55" strokeDasharray="1.2 4" />
        {RING_TICKS.map((t, i) => <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} strokeWidth={t.long ? 1.2 : 0.6} strokeOpacity={t.long ? 0.9 : 0.5} />)}
        <circle cx={MX} cy={MY} r="75" strokeOpacity="0.4" />
        {ZODIAC.map((z, i) => <path key={i} d={markPath(z.kind, z.p)} fill={i % 2 ? SOFT : GOLD} fillOpacity="0.85" stroke="none" />)}
      </g>
      {/* a soft golden highlight that travels once around the outer ring */}
      <g className="va-sweep">
        <circle cx={MX} cy={MY} r="90" stroke={SOFT} strokeWidth="2" strokeLinecap="round" strokeDasharray="34 532" strokeOpacity="0.95" />
        <circle cx={MX} cy={MY} r="90" stroke="#fff" strokeWidth="0.8" strokeLinecap="round" strokeDasharray="12 554" strokeDashoffset="-10" strokeOpacity="0.9" />
      </g>

      {/* stable inner numerology instrument: concentric rings, radial markings, a nine-sided figure and a spoke to every numeral */}
      <g stroke={GOLD} strokeWidth="0.8" fill="none">
        <circle cx={MX} cy={MY} r="60" strokeOpacity="0.45" />
        <circle cx={MX} cy={MY} r="50.5" strokeOpacity="0.4" />
        <circle cx={MX} cy={MY} r="46" strokeOpacity="0.5" />
        <circle cx={MX} cy={MY} r="32" strokeOpacity="0.4" strokeDasharray="2 4" />
        <circle cx={MX} cy={MY} r="18" strokeOpacity="0.55" fill={SOFT} fillOpacity="0.14" />
        {INNER_RADIALS.map((t, i) => <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} strokeOpacity="0.45" />)}
        <path d={NONAGON_OUT} strokeOpacity="0.55" />
        <path d={NONAGON_IN} strokeOpacity="0.4" />
        {SPOKES.map((t, i) => <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} strokeOpacity="0.5" />)}
        <circle cx={MX} cy={MY} r="3" fill={GOLD} stroke="none" fillOpacity="0.9" />
      </g>

      {/* the nine numerals: upright, evenly spaced, each in a small gold marker, all clear of the car. The one the calculation lands on glows. */}
      <g fontSize="11.5" fontWeight="600" textAnchor="middle" dominantBaseline="central" fill="#8A5E22" style={{ fontFamily: "Cinzel, Georgia, serif" }}>
        {NUMERALS.map((d) => {
          const picked = selected === d.n;
          return (
            <g key={d.n} data-numeral={d.n} data-picked={picked ? "true" : undefined}>
              {picked && <circle className="va-pick" style={{ animationDelay: `${pickDelay}s` }} cx={d.p[0]} cy={d.p[1]} r="13" fill={SOFT} />}
              <circle cx={d.p[0]} cy={d.p[1]} r="9" fill={picked ? SOFT : PEARL} fillOpacity={picked ? 0.95 : 0.9} stroke={picked ? COPPER : GOLD} strokeWidth={picked ? 1.3 : 0.9} />
              <text x={d.p[0]} y={d.p[1] + 0.6} fill={picked ? BURGUNDY : "#8A5E22"}>{d.n}</text>
            </g>
          );
        })}
      </g>

      {/* a few particles slowly orbiting the mandala, and soft star twinkles */}
      <g className="va-orbit" fill={SOFT}>
        {PARTICLES.map((p, i) => <circle key={i} className="va-twinkle" style={{ animationDelay: `${p.d}s` }} cx={p.x} cy={p.y} r={p.r} />)}
      </g>
      {SPARKLES.map(([x, y, r], i) => (
        <path key={i} className="va-twinkle" style={{ animationDelay: `${i * 0.8}s` }} d={star(x, y, r)} fill={i % 2 ? "#D9A38F" : GOLD} />
      ))}

      {/* ground shadow (stays put while the car floats a hair above it) */}
      <ellipse cx="280" cy="322" rx="242" ry="9" fill={u("ground")} />

      {/* ---- the car ---- */}
      <g className="va-car">
        {/* wheel wells */}
        <path d={WELL_R} fill={DEEP} />
        <path d={WELL_F} fill={DEEP} />

        {/* body */}
        <path d={BODY} fill={u("body")} stroke={COPPER} strokeWidth="0.9" strokeOpacity="0.8" strokeLinejoin="round" />
        <g clipPath={u("body-clip")}>
          {/* shoulder character line and soft reflections */}
          <path d="M44 250Q150 242 262 244Q380 246 510 260L510 268Q380 254 262 252Q150 250 44 260Z" fill="#fff" opacity="0.07" />
          <path d="M44 248Q150 240 262 242Q380 244 510 258" stroke={u("line")} strokeWidth="1.5" />
          <path d="M60 296Q280 300 500 294L500 306L60 306Z" fill={DEEP} opacity="0.35" />
          <path d="M108 302H392" stroke={COPPER} strokeWidth="1.2" opacity="0.65" />
          {/* roof / hood rim light */}
          <path d="M236 181.5Q262 180.5 330 181.5" stroke={PEARL} strokeWidth="1.1" opacity="0.5" strokeLinecap="round" />
          <path d="M412 238Q458 242 498 252" stroke={PEARL} strokeWidth="0.9" opacity="0.4" strokeLinecap="round" />
          {/* slow metallic sheen across the body */}
          <rect className="va-sheen" x="20" y="170" width="70" height="150" fill={u("sheen")} />
        </g>

        {/* glass: tinted, with a sky reflection and light streaks */}
        <path d="M164 240Q184 214 224 196Q242 189 262 188L292 188L292 240Z" fill={u("glass")} stroke={GOLD} strokeWidth="0.8" strokeOpacity="0.7" />
        <path d="M302 188L330 188Q354 190 366 206Q382 222 396 240L302 240Z" fill={u("glass")} stroke={GOLD} strokeWidth="0.8" strokeOpacity="0.7" />
        <path d="M164 240Q184 214 224 196Q242 189 262 188L292 188L292 214Q230 214 164 240Z" fill={u("sky")} />
        <path d="M302 188L330 188Q354 190 366 206L372 214Q340 206 302 212Z" fill={u("sky")} />
        <path d="M214 232L248 194M256 234L276 196M322 232L340 196" stroke="#fff" strokeWidth="2.4" opacity="0.2" strokeLinecap="round" />
        <path d="M292 188H302V240H292Z" fill={BURGUNDY} />

        {/* trim, door shut lines, handles, mirror */}
        <path d="M158 243Q280 238 402 243" stroke={u("gold")} strokeWidth="1.1" opacity="0.85" />
        <path d="M212 245V294M297 241V296M388 244V294" stroke={DEEP} strokeWidth="0.9" opacity="0.55" />
        <rect x="246" y="258" width="22" height="3.4" rx="1.7" fill={u("gold")} />
        <rect x="332" y="258" width="22" height="3.4" rx="1.7" fill={u("gold")} />
        <path d="M376 238Q386 232 398 237L396 246Q386 248 377 245Z" fill={BURGUNDY} stroke={COPPER} strokeWidth="0.8" />

        {/* lights: slim headlight with a DRL line, wrap-around tail light, small grille */}
        <path d="M488 254Q508 253 523 262L520 271Q502 268 488 262Z" fill={u("lamp")} stroke={GOLD} strokeWidth="0.6" />
        <path d="M491 258Q508 258 519 264" stroke="#fff" strokeWidth="0.9" opacity="0.9" strokeLinecap="round" />
        <path d="M494 288L521 284L520 297Q508 301 495 299Z" fill={DEEP} stroke={GOLD} strokeWidth="0.5" strokeOpacity="0.7" />
        <path d="M497 291L518 288M497 295L518 292" stroke={GOLD} strokeWidth="0.6" opacity="0.7" />
        <path d="M36 266Q35 250 48 243L64 241L65 256Q52 259 40 268Z" fill={u("tail")} stroke={GOLD} strokeWidth="0.5" strokeOpacity="0.7" />
        <path d="M40 252Q50 246 62 245" stroke={SOFT} strokeWidth="1" opacity="0.9" strokeLinecap="round" />
        <path d="M42 262Q52 257 63 254" stroke={PEARL} strokeWidth="0.6" opacity="0.5" strokeLinecap="round" />
        <path d="M38 300H60M36 282H44" stroke={COPPER} strokeWidth="0.8" opacity="0.5" />
      </g>

      {/* wheels: premium gold alloy rims */}
      {WHEELS.map((w) => (
        <g key={w.cx}>
          <circle cx={w.cx} cy={WHEEL_Y} r="32" fill={DEEP} />
          <circle cx={w.cx} cy={WHEEL_Y} r="27.5" stroke={BURGUNDY} strokeWidth="1.4" />
          <circle cx={w.cx} cy={WHEEL_Y} r="25" stroke={GOLD} strokeWidth="0.5" strokeOpacity="0.6" />
          <circle cx={w.cx} cy={WHEEL_Y} r="22" fill={u("gold")} />
          <g className="va-wheel" style={{ transformOrigin: `${w.cx}px ${WHEEL_Y}px` }}>
            <g transform={`translate(${w.cx} ${WHEEL_Y})`}>
              {WEDGES.map((d, i) => <path key={i} d={d} fill={DEEP} fillOpacity="0.85" />)}
              <circle r="8" fill="none" stroke={DEEP} strokeWidth="0.8" strokeOpacity="0.6" />
            </g>
          </g>
          <circle cx={w.cx} cy={WHEEL_Y} r="5" fill={PEARL} stroke={GOLD} strokeWidth="1" />
          <path d={`M${w.cx + 6} ${WHEEL_Y - 22}A24 24 0 0 1 ${w.cx + 22} ${WHEEL_Y - 6}`} stroke={COPPER} strokeWidth="2" strokeOpacity="0.55" strokeLinecap="round" />
          <g clipPath={u(`rim-${w.cx}`)}>
            <rect className="va-rimsweep" style={{ animationDelay: w.delay }} x={w.cx - 50} y={WHEEL_Y - 24} width="14" height="48" fill={u("sheen")} />
          </g>
        </g>
      ))}

      {/* ---- number plate: pearl cream, rose-copper edge, centred beneath the car ---- */}
      <g key={digits}>
        <ellipse cx="280" cy="380" rx={plateW / 2 - 6} ry="4.5" fill={BURGUNDY} opacity="0.16" />
        {hasPlate && <rect className="va-plate-glow" x={plateX - 5} y="333" width={plateW + 10} height="48" rx="11" fill={SOFT} />}
        <rect x={plateX} y="338" width={plateW} height="38" rx="7" fill={u("plate")} stroke={COPPER} strokeWidth="1.6" />
        <rect x={plateX + 4.5} y="342.5" width={plateW - 9} height="29" rx="4" stroke={GOLD} strokeWidth="0.7" strokeOpacity="0.7" />
        <circle cx={plateX + 11} cy="357" r="1.5" fill={COPPER} fillOpacity="0.7" />
        <circle cx={plateX + plateW - 11} cy="357" r="1.5" fill={COPPER} fillOpacity="0.7" />
        {hasPlate ? (
          <g fill={BURGUNDY} fontSize="25" fontWeight="700" textAnchor="middle" style={{ fontFamily: "Cinzel, Georgia, serif" }}>
            {slots.map((c, i) => (
              <text key={i} className="va-digit" style={{ animationDelay: `${0.25 + i * 0.28}s` }} x={280 + (i - (slots.length - 1) / 2) * step} y="365">
                {c}
              </text>
            ))}
          </g>
        ) : (
          <g fill={COPPER} fillOpacity="0.75">
            {slots.map((_, i) => <path key={i} d={star(280 + (i - 1.5) * 24, 357, 4.5)} />)}
            <g clipPath={u("plate-clip")}>
              <rect className="va-plateshimmer" x={plateX - 40} y="336" width="40" height="42" fill={u("sheen")} />
            </g>
          </g>
        )}
      </g>
      {working && (
        <text className="va-fade" style={{ animationDelay: `${0.4 + slots.length * 0.28}s`, fontFamily: "'DM Sans', system-ui, sans-serif" }} x="280" y="397" textAnchor="middle" fontSize="11.5" letterSpacing="1.5" fill="#805B58">
          {working}
        </text>
      )}
    </svg>
  );
}
