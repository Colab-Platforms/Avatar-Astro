import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { tarotCardName, type TarotCard } from "@/data/tarotData";

/**
 * Local, resolution-independent tarot illustrations (no external images, no emoji).
 *
 * One deck, one visual language: a deep-wine card with a double champagne-gold border and corner ornaments, an arched
 * "window" that holds the illustration, and fine engraved detail inside it. Figures are robed silhouettes in two tones of
 * gold (light and shadow), the landscape is layered bronze, and every card keeps to the same palette. The top and bottom
 * bands of the card are left clear: the card components set the Roman numeral and the title there.
 *
 * The 22 Major Arcana have their own scene each (Rider-Waite symbolism); the Minor Arcana use the traditional pip layouts
 * for Ace to Ten and a crowned figure for the four court cards, each in its suit's emblem.
 */

const GOLD = "#C9A24B";
const GOLD_L = "#EBD393";
const BRONZE = "#8C6A3A";
const IVORY = "#E6CC8C";
const WINE = "#0C0806";
const ROSE = "#B58A3C";
const SOLID = "#D4AE58";

/**
 * Engraved style: forms are drawn as gold outlines on black, shadow sides are fine gold hatching, and only the key light
 * (sun, moon, faces, blades) is solid gold. The hatch pattern is declared in every card's <defs> under the same id.
 */
const HATCH = "url(#tarot-hatch) #4A3A1A";
const fillGold = { fill: WINE, stroke: GOLD, strokeWidth: 0.55, strokeLinejoin: "round" } as const;
const fillShade = { fill: HATCH, stroke: "none" } as const;
const fillIvory = { fill: IVORY, stroke: WINE, strokeWidth: 0.25 } as const;
const fillWine = { fill: WINE, stroke: "none" } as const;
const fillRose = { fill: ROSE, stroke: "none" } as const;
const ln = { fill: "none", stroke: GOLD_L, strokeWidth: 0.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const lnG = { fill: "none", stroke: GOLD, strokeWidth: 0.9, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const lnW = { fill: "none", stroke: GOLD, strokeWidth: 0.45, strokeLinecap: "round", opacity: 0.6 } as const;

// ─── Drawing helpers ─────────────────────────────────────────────────────────

/** A robed, dignified figure: shoulders, bell-shaped robe in light and shadow, head. `top` is the crown of the head, `h` the full height. */
const robe = (cx: number, top: number, h: number, o: { halo?: boolean; hood?: boolean; ivoryRobe?: boolean } = {}): ReactNode => {
  const s = h * 0.13, b = h * 0.27, y1 = top + h * 0.2, y3 = top + h, ym = top + h * 0.55;
  const mid = ym + (y3 - ym) * 0.5;
  const full = `M${cx - s} ${y1}C${cx - s * 1.15} ${ym} ${cx - b * 0.95} ${mid} ${cx - b} ${y3}L${cx + b} ${y3}C${cx + b * 0.95} ${mid} ${cx + s * 1.15} ${ym} ${cx + s} ${y1}Q${cx} ${y1 - s * 0.8} ${cx - s} ${y1}Z`;
  const half = `M${cx} ${y1 - s * 0.35}L${cx + s} ${y1}C${cx + s * 1.15} ${ym} ${cx + b * 0.95} ${mid} ${cx + b} ${y3}L${cx} ${y3}Z`;
  const hr = h * 0.085, hy = top + h * 0.1;
  return (
    <g>
      {o.halo && <circle cx={cx} cy={hy} r={hr * 1.9} {...ln} />}
      <path d={full} {...(o.ivoryRobe ? { fill: WINE, stroke: GOLD_L, strokeWidth: 0.7, strokeLinejoin: "round" as const } : fillGold)} />
      <path d={half} {...fillShade} opacity={o.ivoryRobe ? 0.55 : 1} />
      <path d={`M${cx - b * 0.35} ${ym + 2}L${cx - b * 0.55} ${y3}M${cx + b * 0.25} ${ym}L${cx + b * 0.4} ${y3}`} {...lnW} />
      <path d={`M${cx - s * 0.9} ${y1 + 1}Q${cx} ${y1 + s * 0.9} ${cx + s * 0.9} ${y1 + 1}`} {...lnW} />
      {o.hood ? <path d={`M${cx - hr * 1.5} ${hy + hr * 1.6}Q${cx - hr * 1.7} ${hy - hr * 1.7} ${cx} ${hy - hr * 1.9}Q${cx + hr * 1.7} ${hy - hr * 1.7} ${cx + hr * 1.5} ${hy + hr * 1.6}Z`} {...fillShade} /> : null}
      <circle cx={cx} cy={hy} r={hr} {...fillIvory} />
    </g>
  );
};

const arm = (x1: number, y1: number, x2: number, y2: number): ReactNode => (
  <g>
    <path d={`M${x1} ${y1}L${x2} ${y2}`} stroke={GOLD} strokeWidth="1.7" strokeLinecap="round" fill="none" />
    <circle cx={x2} cy={y2} r="1" {...fillIvory} />
  </g>
);

/** A fluted column with capital and base. */
const column = (x: number, top: number, bottom: number, w = 7): ReactNode => (
  <g>
    <rect x={x - w / 2} y={top} width={w} height={bottom - top} {...fillGold} />
    <rect x={x} y={top} width={w / 2} height={bottom - top} {...fillShade} opacity="0.55" />
    <path d={`M${x - w * 0.18} ${top + 2}V${bottom - 2}M${x + w * 0.18} ${top + 2}V${bottom - 2}`} {...lnW} />
    <rect x={x - w * 0.8} y={top - 3} width={w * 1.6} height="3" {...fillGold} />
    <rect x={x - w * 0.7} y={top - 5.2} width={w * 1.4} height="2.2" {...fillIvory} />
    <rect x={x - w * 0.8} y={bottom} width={w * 1.6} height="3" {...fillGold} />
  </g>
);

/** Layered hills / mountains as a bronze silhouette with a fine gold crest line. */
const hills = (d: string, o = 0.7): ReactNode => (
  <g>
    <path d={d} {...fillShade} opacity={o} />
    <path d={d.replace(/V\d+H\d+Z$/, "")} {...ln} opacity="0.55" />
  </g>
);

const ground = (y = 108): ReactNode => (
  <g>
    <path d={`M10 ${y}Q30 ${y - 4} 50 ${y}T90 ${y}V130H10Z`} {...fillShade} opacity="0.85" />
    <path d={`M10 ${y}Q30 ${y - 4} 50 ${y}T90 ${y}`} {...lnG} />
  </g>
);

const star8 = (cx: number, cy: number, r: number, key?: string | number): ReactNode => (
  <path
    key={key}
    d={`M${cx} ${cy - r}L${cx + r * 0.26} ${cy - r * 0.26}L${cx + r} ${cy}L${cx + r * 0.26} ${cy + r * 0.26}L${cx} ${cy + r}L${cx - r * 0.26} ${cy + r * 0.26}L${cx - r} ${cy}L${cx - r * 0.26} ${cy - r * 0.26}Z`}
    fill={SOLID}
  />
);

const crescent = (cx: number, cy: number, r: number, fill: object = { fill: SOLID }): ReactNode => (
  <path d={`M${cx + r * 0.25} ${cy - r}A${r} ${r} 0 1 0 ${cx + r * 0.25} ${cy + r}A${r * 0.76} ${r * 0.76} 0 1 1 ${cx + r * 0.25} ${cy - r}Z`} {...fill} />
);

/** A solid gold disc ringed by flame-like wavy rays (long and short in turn); `face` adds a calm engraved face. */
const sun = (cx: number, cy: number, r: number, n = 16, reach = 1.7, face = false): ReactNode => (
  <g>
    {Array.from({ length: n }, (_, i) => {
      const long = i % 2 === 0;
      const L = r * (reach - 1.12) * (long ? 1 : 0.7);
      const w = Math.max(0.5, r * (long ? 0.17 : 0.13));
      return (
        <path
          key={i}
          transform={`translate(${cx} ${cy}) rotate(${(i * 360) / n}) translate(0 ${-r * 1.1})`}
          d={`M${-w} 0C${-w * 1.9} ${-L * 0.35} ${w * 1.3} ${-L * 0.62} 0 ${-L}C${w * 2.3} ${-L * 0.55} ${-w * 1.3} ${-L * 0.3} ${w} 0Z`}
          {...fillGold}
          strokeWidth="0.45"
        />
      );
    })}
    <circle cx={cx} cy={cy} r={r * 1.06} fill="none" stroke={GOLD} strokeWidth="0.5" />
    <circle cx={cx} cy={cy} r={r} fill={SOLID} stroke={GOLD_L} strokeWidth="0.5" />
    <circle cx={cx} cy={cy} r={r * 0.87} fill="none" stroke={BRONZE} strokeWidth="0.35" />
    {face ? (
      <g stroke={WINE} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={r * 0.045}>
        <path d={`M${cx - r * 0.5} ${cy - r * 0.16}Q${cx - r * 0.3} ${cy - r * 0.34} ${cx - r * 0.1} ${cy - r * 0.16}Q${cx - r * 0.3} ${cy - r * 0.02} ${cx - r * 0.5} ${cy - r * 0.16}ZM${cx + r * 0.1} ${cy - r * 0.16}Q${cx + r * 0.3} ${cy - r * 0.34} ${cx + r * 0.5} ${cy - r * 0.16}Q${cx + r * 0.3} ${cy - r * 0.02} ${cx + r * 0.1} ${cy - r * 0.16}Z`} />
        <circle cx={cx - r * 0.3} cy={cy - r * 0.16} r={r * 0.06} fill={WINE} />
        <circle cx={cx + r * 0.3} cy={cy - r * 0.16} r={r * 0.06} fill={WINE} />
        <path d={`M${cx - r * 0.56} ${cy - r * 0.32}Q${cx - r * 0.3} ${cy - r * 0.46} ${cx - r * 0.06} ${cy - r * 0.32}M${cx + r * 0.06} ${cy - r * 0.32}Q${cx + r * 0.3} ${cy - r * 0.46} ${cx + r * 0.56} ${cy - r * 0.32}`} />
        <path d={`M${cx} ${cy - r * 0.12}L${cx - r * 0.07} ${cy + r * 0.2}Q${cx} ${cy + r * 0.27} ${cx + r * 0.07} ${cy + r * 0.2}`} />
        <path d={`M${cx - r * 0.2} ${cy + r * 0.42}Q${cx} ${cy + r * 0.38} ${cx + r * 0.2} ${cy + r * 0.42}Q${cx} ${cy + r * 0.5} ${cx - r * 0.2} ${cy + r * 0.42}Z`} />
      </g>
    ) : (
      <circle cx={cx} cy={cy} r={r * 0.3} fill={WINE} opacity="0.55" />
    )}
  </g>
);

/** One wing, mirrored with `dir` = -1. */
const wing = (x: number, y: number, s: number, dir: 1 | -1 = 1): ReactNode => (
  <g transform={`translate(${x} ${y}) scale(${s * dir} ${s})`}>
    <path d="M0 0C8 -13 24 -17 36 -8C32 -6 31 -4 33 -1C28 0 27 3 29 6C23 6 22 9 23 12C15 10 6 6 0 0Z" {...fillGold} />
    <path d="M4 -2C14 -9 24 -10 31 -6M5 1C14 -3 22 -3 28 0M6 4C13 2 19 3 24 6" {...lnW} />
  </g>
);

/** Cups, wands, swords and pentacles as small emblems drawn about (0,0), roughly 14 high. */
const EMBLEM: Record<string, (s?: number) => ReactNode> = {
  Wands: (s = 1) => (
    <g transform={`scale(${s})`}>
      <path d="M0 -9L0 9" stroke={GOLD} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M0 -9L0 9" stroke={BRONZE} strokeWidth="0.6" opacity="0.7" />
      <path d="M0 -5C-3.4 -4.6 -4.2 -2 -2.6 -0.4C-1 -2 0 -3.4 0 -5ZM0 -5C3.4 -4.6 4.2 -2 2.6 -0.4C1 -2 0 -3.4 0 -5ZM0 0C-3 0.6 -3.4 3 -2 4.4C-0.8 3 0 1.6 0 0ZM0 0C3 0.6 3.4 3 2 4.4C0.8 3 0 1.6 0 0Z" {...fillIvory} />
      <path d="M-2.6 9.6H2.6" stroke={GOLD} strokeWidth="1.2" strokeLinecap="round" />
    </g>
  ),
  Cups: (s = 1) => (
    <g transform={`scale(${s})`}>
      <path d="M-5.5 -7H5.5C5.5 -1 3 1.5 0 2C-3 1.5 -5.5 -1 -5.5 -7Z" {...fillGold} />
      <path d="M0 -7H5.5C5.5 -1 3 1.5 0 2Z" {...fillShade} opacity="0.7" />
      <path d="M0 2V6M-3.5 7.6H3.5" stroke={GOLD} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M-5.5 -4.6H5.5" stroke={GOLD} strokeWidth="0.5" opacity="0.6" />
    </g>
  ),
  Swords: (s = 1) => (
    <g transform={`scale(${s})`}>
      <path d="M0 -9L1.8 3.2H-1.8Z" {...fillIvory} />
      <path d="M0 -9L1.8 3.2H0Z" fill="#CBB98F" />
      <path d="M-5 3.6H5M0 3.6V8" stroke={GOLD} strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="0" cy="8.6" r="1.1" {...fillGold} />
    </g>
  ),
  Pentacles: (s = 1) => (
    <g transform={`scale(${s})`}>
      <circle r="7" {...fillGold} />
      <circle r="7" fill="none" stroke={GOLD} strokeWidth="0.5" opacity="0.6" />
      <path d="M0 -5L2.9 3.9L-4.7 -1.5H4.7L-2.9 3.9Z" fill="none" stroke={GOLD} strokeWidth="0.8" strokeLinejoin="round" />
    </g>
  ),
};

/** A sunflower in engraved outline: a ring of pointed petals around a hatched seed head. */
const sunflower = (cx: number, cy: number, r: number): ReactNode => (
  <g>
    {Array.from({ length: 14 }, (_, i) => (
      <path key={i} d={`M0 ${-r * 0.5}Q${r * 0.3} ${-r * 0.8} 0 ${-r * 1.25}Q${-r * 0.3} ${-r * 0.8} 0 ${-r * 0.5}Z`} transform={`translate(${cx} ${cy}) rotate(${(i * 360) / 14})`} {...fillGold} strokeWidth="0.4" />
    ))}
    <circle cx={cx} cy={cy} r={r * 0.55} fill={WINE} stroke={GOLD} strokeWidth="0.5" />
    <circle cx={cx} cy={cy} r={r * 0.4} fill={HATCH} />
    <circle cx={cx} cy={cy} r={r * 0.18} fill={SOLID} />
  </g>
);

// ─── Major Arcana: one scene each ────────────────────────────────────────────

const MOTIFS: Record<number, ReactNode> = {
  // 0 The Fool: a traveller at the cliff edge beneath the high sun, white rose in hand
  0: (
    <>
      {sun(66, 44, 6.5, 14)}
      {hills("M14 100L32 78L44 90L60 70L86 100V130H14Z", 0.55)}
      <path d="M14 104Q40 98 58 104L60 130H14Z" {...fillShade} />
      <path d="M14 104Q40 98 58 104" {...lnG} />
      <path d="M58 104L64 118L62 130" {...ln} opacity="0.6" />
      {robe(44, 66, 38)}
      {arm(44, 78, 60, 66)}
      <path d="M60 66L68 54" stroke={BRONZE} strokeWidth="1" strokeLinecap="round" />
      <circle cx="68.6" cy="52.6" r="3.2" {...fillIvory} />
      {arm(44, 78, 34, 88)}
      <circle cx="33" cy="89" r="1.9" {...fillIvory} />
      <path d="M33 89L33 94" stroke={GOLD_L} strokeWidth="0.5" />
    </>
  ),
  // 1 The Magician: infinity above, one hand to the heavens, one to the earth, four tools on the altar
  1: (
    <>
      <path d="M38 40C38 33 46 33 50 40C54 47 62 47 62 40C62 33 54 33 50 40C46 47 38 47 38 40Z" {...lnG} strokeWidth="1.2" />
      {robe(50, 48, 52, { halo: false })}
      {arm(50, 63, 62, 50)}
      <path d="M62 50L66 42" stroke={IVORY} strokeWidth="1.6" strokeLinecap="round" />
      {arm(50, 63, 38, 76)}
      <path d="M26 100H74V104H26Z" {...fillGold} />
      <path d="M30 104V118M70 104V118" stroke={GOLD} strokeWidth="2" />
      <path d="M26 100H74V102H26Z" {...fillIvory} opacity="0.5" />
      <g transform="translate(34 93)">{EMBLEM.Wands(0.5)}</g>
      <g transform="translate(46 93)">{EMBLEM.Cups(0.55)}</g>
      <g transform="translate(58 93)">{EMBLEM.Swords(0.5)}</g>
      <g transform="translate(69 93)">{EMBLEM.Pentacles(0.5)}</g>
      <path d="M18 120Q30 112 34 120M82 120Q70 112 66 120" {...ln} />
    </>
  ),
  // 2 The High Priestess: between the pillars, crowned by the moon, veil of pomegranates behind
  2: (
    <>
      <path d="M32 56H68V122H32Z" fill={WINE} opacity="0.7" />
      {[0, 1, 2, 3, 4].flatMap((r) => [0, 1, 2, 3].map((c) => <circle key={`${r}-${c}`} cx={36 + c * 9 + (r % 2) * 4.5} cy={62 + r * 12} r="2" fill="none" stroke={ROSE} strokeWidth="0.6" opacity="0.7" />))}
      {column(26, 42, 118, 8)}
      {column(74, 42, 118, 8)}
      <text x="26" y="82" fontSize="5" textAnchor="middle" fill={GOLD} fontFamily="Cinzel, serif" fontWeight="700">B</text>
      <text x="74" y="82" fontSize="5" textAnchor="middle" fill={GOLD} fontFamily="Cinzel, serif" fontWeight="700">J</text>
      {robe(50, 58, 58, { ivoryRobe: true })}
      <circle cx="50" cy="63" r="4.6" {...ln} />
      {crescent(40, 56, 3.4)}
      {crescent(60, 56, 3.4, { ...fillIvory })}
      <circle cx="50" cy="54.4" r="2.6" {...fillGold} />
      <path d="M47 80H53M50 77V84" stroke={WINE} strokeWidth="0.8" />
      {crescent(50, 116, 4, fillGold)}
    </>
  ),
  // 3 The Empress: crowned with twelve stars, venus shield, wheat and running water
  3: (
    <>
      {hills("M14 96Q34 84 50 92T86 90V130H14Z", 0.5)}
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 - 90) * (Math.PI / 180);
        return <circle key={i} cx={50 + Math.cos(a) * 15} cy={52 + Math.sin(a) * 6.5} r="1.3" {...fillIvory} />;
      })}
      {robe(50, 52, 56)}
      <circle cx="37" cy="94" r="6" {...fillGold} />
      <circle cx="37" cy="94" r="6" fill="none" stroke={GOLD} strokeWidth="0.5" opacity="0.6" />
      <path d="M37 98.8V105M34 102H40" stroke={GOLD} strokeWidth="0.9" />
      <circle cx="37" cy="93" r="2" fill="none" stroke={GOLD} strokeWidth="0.9" />
      {[16, 22, 28, 72, 78, 84].map((x, i) => (
        <g key={i}>
          <path d={`M${x} 118Q${x + (i < 3 ? 1 : -1)} 106 ${x + (i < 3 ? 2 : -2)} 96`} {...lnG} />
          <path d={`M${x + (i < 3 ? 2 : -2)} 96l-2 3M${x + (i < 3 ? 2 : -2)} 96l2 3M${x + (i < 3 ? 2 : -2)} 100l-2 3M${x + (i < 3 ? 2 : -2)} 100l2 3`} {...ln} />
        </g>
      ))}
      <path d="M40 124Q50 118 60 124" {...ln} opacity="0.7" />
    </>
  ),
  // 4 The Emperor: a stone throne carved with rams, orb and sceptre, mountains behind
  4: (
    <>
      {hills("M14 92L30 70L42 84L58 64L74 84L86 76V130H14Z", 0.55)}
      <path d="M28 70H72V120H28Z" {...fillShade} />
      <path d="M28 70H72V120H28Z" fill="none" stroke={GOLD} strokeWidth="1" />
      <path d="M32 74H68V120H32Z" fill={WINE} opacity="0.55" />
      {[[28, 70, -1], [72, 70, 1]].map(([x, y, d]) => (
        <g key={String(x)}>
          <circle cx={x} cy={y - 2} r="3.3" {...fillGold} />
          <path d={`M${x} ${y - 4}C${x + 7 * (d as number)} ${y - 9} ${x + 9 * (d as number)} ${y} ${x + 4 * (d as number)} ${y + 2}`} {...lnG} strokeWidth="1.2" />
        </g>
      ))}
      {robe(50, 54, 62)}
      <path d="M43 60L45 55L47.5 58L50 53L52.5 58L55 55L57 60Z" {...fillGold} />
      {arm(50, 70, 66, 78)}
      <path d="M66 70V104" stroke={GOLD} strokeWidth="1.4" />
      <circle cx="66" cy="68" r="3" fill="none" stroke={GOLD_L} strokeWidth="0.9" />
      {arm(50, 70, 36, 82)}
      <circle cx="36" cy="79" r="3.4" {...fillRose} />
      <path d="M36 75.6V82.4" stroke={GOLD_L} strokeWidth="0.5" />
    </>
  ),
  // 5 The Hierophant: triple crown, raised blessing, two acolytes, crossed keys
  5: (
    <>
      {column(24, 44, 100, 7)}
      {column(76, 44, 100, 7)}
      <path d="M32 44H68V100H32Z" fill={WINE} opacity="0.5" />
      {robe(50, 56, 50)}
      <path d="M44 56H56M45 53H55M46.5 50H53.5" stroke={GOLD_L} strokeWidth="1.3" strokeLinecap="round" />
      <path d="M50 49V44" stroke={GOLD_L} strokeWidth="0.9" />
      {arm(50, 68, 62, 62)}
      <path d="M36 52V100M31 62H41M32.5 70H39.5M34 78H38" stroke={GOLD_L} strokeWidth="1" strokeLinecap="round" />
      {robe(36, 100, 18, {})}
      {robe(64, 100, 18, {})}
      <g transform="translate(50 116)">
        <path d="M-9 -4L9 4M9 -4L-9 4" stroke={GOLD} strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="-9" cy="-4" r="2" fill="none" stroke={GOLD_L} strokeWidth="0.8" />
        <circle cx="9" cy="-4" r="2" fill="none" stroke={GOLD_L} strokeWidth="0.8" />
      </g>
    </>
  ),
  // 6 The Lovers: an angel in the sun above two figures and the mountain between them
  6: (
    <>
      {sun(50, 44, 6, 16, 1.6)}
      {wing(50, 52, 0.72, 1)}
      {wing(50, 52, 0.72, -1)}
      {robe(50, 46, 28, { halo: false, ivoryRobe: true })}
      {hills("M30 118L50 76L70 118Z", 0.75)}
      <path d="M50 76L46 86L50 84L54 88Z" {...fillIvory} opacity="0.8" />
      {robe(30, 80, 38)}
      {robe(70, 80, 38)}
      <path d="M14 104Q20 96 24 104M76 98Q82 88 86 98" {...ln} opacity="0.6" />
      <circle cx="22" cy="96" r="2" {...fillRose} />
      <circle cx="26" cy="99" r="2" {...fillRose} />
      <path d="M78 94Q81 90 79 86Q83 89 82 93Z" {...fillRose} />
    </>
  ),
  // 7 The Chariot: starred canopy, laurelled charioteer, a winged emblem and two sphinxes
  7: (
    <>
      {hills("M14 96L22 84L30 96L38 80L46 96L54 82L62 96L72 78L80 96L86 90V130H14Z", 0.45)}
      <path d="M24 50Q50 36 76 50V54H24Z" {...fillGold} />
      {[32, 41, 50, 59, 68].map((x, i) => <circle key={i} cx={x} cy={i % 2 ? 50 : 48.6} r="1.2" fill={WINE} />)}
      <path d="M28 54V76M72 54V76" stroke={GOLD} strokeWidth="1.5" />
      {robe(50, 56, 32)}
      <path d="M45 58Q50 52 55 58" {...ln} />
      <rect x="26" y="78" width="48" height="16" rx="1.5" {...fillGold} />
      <rect x="26" y="78" width="48" height="16" rx="1.5" fill="none" stroke={GOLD} strokeWidth="0.5" opacity="0.6" />
      <circle cx="50" cy="86" r="3.2" {...fillWine} />
      {wing(50, 86, 0.28, 1)}
      {wing(50, 86, 0.28, -1)}
      <circle cx="34" cy="100" r="7" fill="none" stroke={GOLD} strokeWidth="1.5" />
      <circle cx="66" cy="100" r="7" fill="none" stroke={GOLD} strokeWidth="1.5" />
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * 45 * Math.PI) / 180;
        return <g key={i}><path d={`M34 100L${34 + Math.cos(a) * 7} ${100 + Math.sin(a) * 7}M66 100L${66 + Math.cos(a) * 7} ${100 + Math.sin(a) * 7}`} {...ln} /></g>;
      })}
      <path d="M14 116C14 108 22 104 28 108L24 116Z" {...fillGold} />
      <path d="M86 116C86 108 78 104 72 108L76 116Z" {...fillIvory} />
      <circle cx="20" cy="105" r="2.6" {...fillGold} />
      <circle cx="80" cy="105" r="2.6" {...fillIvory} />
    </>
  ),
  // 8 Strength: infinity above, a gentle hand on the lion, mountains and flowers
  8: (
    <>
      {hills("M14 96L34 74L50 90L68 70L86 96V130H14Z", 0.5)}
      <path d="M40 38C40 33 46 33 50 38C54 43 60 43 60 38C60 33 54 33 50 38C46 43 40 43 40 38Z" {...lnG} strokeWidth="1.1" />
      {robe(36, 46, 56, { ivoryRobe: true })}
      <path d="M30 48Q36 41 42 48" {...lnG} />
      {[31, 34, 37, 40].map((x, i) => <circle key={i} cx={x} cy={47} r="1" {...fillRose} />)}
      {/* the lion */}
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i * 360) / 14 - 90;
        const r = (a * Math.PI) / 180;
        return <path key={i} d={`M${66 + Math.cos(r) * 9} ${94 + Math.sin(r) * 9}L${66 + Math.cos(r) * 15} ${94 + Math.sin(r) * 15}`} {...lnG} strokeWidth="2" />;
      })}
      <circle cx="66" cy="94" r="10" {...fillGold} />
      <path d="M60.6 91.4H64.4M67.6 91.4H71.4M66 92.5V97.2M63.6 97.2H68.4L66 99.8Z" stroke={GOLD} strokeWidth="0.8" fill="none" strokeLinejoin="round" />
      <circle cx="62.4" cy="93.4" r="0.8" {...fillWine} />
      <circle cx="69.6" cy="93.4" r="0.8" {...fillWine} />
      <path d="M62 108Q66 104 70 108L72 120H60Z" {...fillShade} />
      {arm(40, 70, 58, 90)}
    </>
  ),
  // 9 The Hermit: a lone hooded wayfarer on the peak with a lantern holding a six-point star
  9: (
    <>
      {[[22, 40], [78, 36], [30, 58], [72, 54], [86, 70]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="0.9" {...fillIvory} />)}
      <path d="M14 122L36 92L46 100L58 70L86 122Z" {...fillShade} />
      <path d="M58 70L52 84L57 80L61 86L64 80Z" {...fillIvory} opacity="0.85" />
      <path d="M14 122L36 92L46 100L58 70L86 122" fill="none" stroke={GOLD} strokeWidth="0.8" />
      {robe(54, 46, 30, { hood: true })}
      <path d="M66 52V76" stroke={GOLD_L} strokeWidth="1.1" />
      {arm(54, 58, 66, 62)}
      <rect x="40" y="60" width="9" height="12" rx="1.2" fill="none" stroke={GOLD_L} strokeWidth="0.8" />
      <path d="M44.5 62.2L47 66.4H42ZM44.5 70L42 65.8H47Z" {...fillGold} />
      {arm(54, 58, 49, 64)}
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i * 45 * Math.PI) / 180;
        return <path key={i} d={`M44.5 66L${44.5 + Math.cos(a) * 11} ${66 + Math.sin(a) * 11}`} {...ln} opacity="0.55" />;
      })}
    </>
  ),
  // 10 Wheel of Fortune: the great wheel with its ring of signs, four winged guardians at the corners
  10: (
    <>
      {[[26, 44, 0], [74, 44, 1], [26, 108, 2], [74, 108, 3]].map(([x, y, k]) => (
        <g key={String(k)}>
          <circle cx={x as number} cy={y as number} r="5.5" fill="none" stroke={GOLD} strokeWidth="0.8" />
          {wing(x as number, y as number, 0.2, 1)}
          {wing(x as number, y as number, 0.2, -1)}
          <circle cx={x as number} cy={y as number} r="1.8" {...fillIvory} />
        </g>
      ))}
      <circle cx="50" cy="76" r="27" fill="none" stroke={GOLD} strokeWidth="2.2" />
      <circle cx="50" cy="76" r="22" fill="none" stroke={GOLD_L} strokeWidth="0.7" />
      <circle cx="50" cy="76" r="9" {...fillGold} />
      <circle cx="50" cy="76" r="9" fill="none" stroke={GOLD} strokeWidth="0.5" opacity="0.6" />
      <circle cx="50" cy="76" r="3" {...fillWine} />
      {Array.from({ length: 8 }, (_, i) => {
        const a = ((i * 45 - 90) * Math.PI) / 180;
        return (
          <g key={i}>
            <path d={`M${50 + Math.cos(a) * 9} ${76 + Math.sin(a) * 9}L${50 + Math.cos(a) * 27} ${76 + Math.sin(a) * 27}`} stroke={GOLD} strokeWidth="1.1" />
            <circle cx={50 + Math.cos(a + 0.39) * 24.5} cy={76 + Math.sin(a + 0.39) * 24.5} r="1.3" {...fillIvory} />
          </g>
        );
      })}
      <path d="M44 46Q50 38 56 46" {...lnG} />
      <circle cx="50" cy="43" r="2.4" {...fillGold} />
    </>
  ),
  // 11 Justice: crowned, seated between pillars with the upright sword and the scales
  11: (
    <>
      {column(24, 46, 112, 7)}
      {column(76, 46, 112, 7)}
      <path d="M30 46H70V112H30Z" fill={WINE} opacity="0.5" />
      {robe(50, 52, 60)}
      <path d="M45 54L46.5 50L50 53L53.5 50L55 54Z" {...fillGold} />
      <path d="M62 38V76" stroke={IVORY} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M62 36L63.6 42H60.4Z" {...fillIvory} />
      <path d="M57 74H67" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" />
      {arm(50, 68, 62, 74)}
      <path d="M30 74H46" stroke={GOLD} strokeWidth="1.1" />
      <path d="M33 74L30 86H36ZM43 74L40 86H46Z" fill="none" stroke={GOLD_L} strokeWidth="0.6" />
      <path d="M29 86Q33 90 37 86M39 86Q43 90 47 86" {...lnG} />
      {arm(50, 68, 38, 74)}
      <circle cx="50" cy="70" r="1.6" {...fillWine} />
    </>
  ),
  // 12 The Hanged Man: a haloed figure suspended by one foot from a living T-frame
  12: (
    <>
      <path d="M20 44H80" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
      <path d="M20 44H80" stroke={BRONZE} strokeWidth="1" opacity="0.7" />
      <path d="M26 44V118M74 44V118" stroke={GOLD} strokeWidth="2.4" />
      {[[30, 42], [24, 50], [70, 42], [76, 50], [34, 48], [66, 48]].map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx="3" ry="1.5" transform={`rotate(${i * 30} ${x} ${y})`} {...fillShade} opacity="0.9" />)}
      <path d="M50 44V62" stroke={IVORY} strokeWidth="0.9" />
      <path d="M45 82H55L53.4 99H46.6Z" {...fillGold} />
      <path d="M50 82H55L53.4 99H50Z" {...fillShade} opacity="0.75" />
      <path d="M50 61V82" stroke={GOLD} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M51.5 82L60.5 73L51.5 67" fill="none" stroke={GOLD} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M47.5 91L40.5 84L49 82.6" fill="none" stroke={GOLD_L} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="50" cy="107" r="5.2" {...fillIvory} />
      <circle cx="50" cy="107" r="9" {...ln} />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 * Math.PI) / 180;
        return <path key={i} d={`M${50 + Math.cos(a) * 10} ${107 + Math.sin(a) * 10}L${50 + Math.cos(a) * 13.5} ${107 + Math.sin(a) * 13.5}`} {...ln} />;
      })}
    </>
  ),
  // 13 Death: the scythe and the white rose before a rising sun between two towers
  13: (
    <>
      {hills("M14 100Q40 92 50 100T86 98V130H14Z", 0.5)}
      <path d="M22 108V78L26 74L30 78V108M70 108V78L74 74L78 78V108" {...fillShade} />
      <path d="M22 108V78L26 74L30 78V108M70 108V78L74 74L78 78V108" fill="none" stroke={GOLD} strokeWidth="0.8" />
      {sun(50, 96, 8, 14, 1.6)}
      <path d="M34 108Q50 80 66 108" {...fillWine} />
      <path d="M20 46Q40 34 62 48" fill="none" stroke={IVORY} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M62 48L36 112" stroke={GOLD} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M20 46Q18 54 26 56Q22 52 24 48Z" {...fillIvory} />
      {/* the white rose */}
      {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={50 + Math.cos(((a - 90) * Math.PI) / 180) * 4.6} cy={64 + Math.sin(((a - 90) * Math.PI) / 180) * 4.6} r="3.2" {...fillIvory} />)}
      <circle cx="50" cy="64" r="2.3" {...fillGold} />
      <path d="M14 118Q32 112 50 118T86 118" {...ln} opacity="0.6" />
    </>
  ),
  // 14 Temperance: a winged angel pouring between two cups, one foot in the water
  14: (
    <>
      {hills("M14 100L34 82L50 94L66 74L86 100V130H14Z", 0.45)}
      {sun(66, 64, 3.4, 12, 1.8)}
      {wing(50, 62, 0.74, 1)}
      {wing(50, 62, 0.74, -1)}
      {robe(50, 44, 66, { halo: true, ivoryRobe: true })}
      <circle cx="50" cy="50" r="1.1" {...fillGold} />
      <path d="M46.5 76H53.5L50 82Z" fill="none" stroke={WINE} strokeWidth="0.7" />
      <path d="M46.5 76H53.5" stroke={WINE} strokeWidth="0.7" />
      {arm(50, 66, 36, 74)}
      {arm(50, 66, 64, 82)}
      <g transform="translate(34 76)">{EMBLEM.Cups(0.7)}</g>
      <g transform="translate(66 84)">{EMBLEM.Cups(0.7)}</g>
      <path d="M36 80Q50 72 63 80" fill="none" stroke={GOLD_L} strokeWidth="0.9" strokeDasharray="1.4 1.2" />
      <path d="M14 118Q32 110 50 116T86 114" {...lnG} />
      <path d="M14 124Q32 116 50 122T86 120" {...ln} opacity="0.7" />
      {[22, 30, 70, 78].map((x, i) => <path key={i} d={`M${x} 112V104M${x} 106Q${x - 2} 104 ${x - 2.4} 101M${x} 106Q${x + 2} 104 ${x + 2.4} 101`} {...ln} />)}
    </>
  ),
  // 15 The Devil: horned figure on the pedestal beneath an inverted pentagram, two chained souls
  15: (
    <>
      <circle cx="50" cy="48" r="9" fill="none" stroke={GOLD} strokeWidth="1" />
      <path d="M50 57L44.2 39.5L58.9 50.3H41.1L55.8 39.5Z" fill="none" stroke={GOLD_L} strokeWidth="0.9" strokeLinejoin="round" />
      {wing(50, 70, 0.68, 1)}
      {wing(50, 70, 0.68, -1)}
      <path d="M40 70Q38 58 44 56Q50 62 56 56Q62 58 60 70Z" {...fillGold} />
      <path d="M44 63Q41 52 36 54Q38 59 42 62M56 63Q59 52 64 54Q62 59 58 62" {...fillShade} />
      <circle cx="50" cy="64" r="6.2" {...fillGold} />
      <path d="M44.6 61Q42 54 38 55M55.4 61Q58 54 62 55" {...lnG} strokeWidth="1.5" />
      <path d="M47.6 64H48.8M51.2 64H52.4" stroke={GOLD} strokeWidth="1.1" strokeLinecap="round" />
      <path d="M48.4 68.2H51.6" stroke={GOLD} strokeWidth="0.8" strokeLinecap="round" />
      <path d="M38 86H62V96H38Z" {...fillShade} />
      <path d="M38 86H62V96H38Z" fill="none" stroke={GOLD} strokeWidth="0.9" />
      <path d="M42 90H58" {...lnW} />
      {[30, 70].map((x, i) => (
        <g key={i}>
          <path d={`M${x} 96Q${x - 3} 108 ${x} 118Q${x + 3} 108 ${x} 96Z`} {...fillGold} />
          <circle cx={x} cy="94" r="2.6" {...fillIvory} />
          <path d={`M${x - 2.4} 91.4L${x - 3.6} 88.6M${x + 2.4} 91.4L${x + 3.6} 88.6`} {...lnG} />
          <path d={`M${x} 100Q${i ? x - 9 : x + 9} 98 ${i ? 62 : 38} 91`} {...ln} strokeDasharray="1.5 1" />
        </g>
      ))}
    </>
  ),
  // 16 The Tower: lightning strikes the crowned tower; the crown falls, flames at the windows
  16: (
    <>
      {[[22, 40], [80, 46], [70, 34]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="0.9" {...fillIvory} />)}
      <path d="M14 122L30 104L42 110L50 96L62 108L72 100L86 122Z" {...fillShade} opacity="0.8" />
      <path d="M38 112L40 66H60L62 112Z" {...fillGold} />
      <path d="M50 66H60L62 112H50Z" {...fillShade} opacity="0.7" />
      <path d="M36 66H64V62H36Z" {...fillShade} />
      <path d="M38 62L40 56H42L42 60H46L46 56H48L48 60H52L52 56H54L54 60H58V56H60L62 62Z" {...fillGold} />
      <path d="M44 80H49V88H44ZM52 80H57V88H52ZM47 96H53V106H47Z" {...fillWine} />
      <path d="M46.5 80Q45 76 47.4 74Q48 77 49 78ZM54.5 80Q53 76 55.4 74Q56 77 57 78Z" {...fillRose} />
      <path d="M72 24L58 54L66 54L52 82" fill="none" stroke={IVORY} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M72 24L58 54L66 54L52 82" fill="none" stroke={GOLD_L} strokeWidth="0.8" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M30 40L34 46L28 46ZM24 56L29 60L23 61Z" {...fillGold} />
      <path d="M32 34L36 30L40 34L38 38H34Z" {...fillGold} transform="rotate(-24 36 34)" />
      {[[26, 72], [74, 66], [30, 88], [72, 90], [22, 58], [78, 78]].map(([x, y], i) => <path key={i} d={`M${x} ${y}q-1.6 2.6 0 4q1.6-1.4 0-4Z`} {...fillRose} />)}
      {[[24, 96, -20], [76, 100, 30]].map(([x, y, r], i) => (
        <g key={i} transform={`rotate(${r} ${x} ${y})`}>
          <circle cx={x} cy={y} r="1.8" {...fillIvory} />
          <path d={`M${x} ${y + 2}V${y + 8}M${x - 3} ${y + 4}H${x + 3}M${x} ${y + 8}L${x - 2} ${y + 12}M${x} ${y + 8}L${x + 2} ${y + 12}`} stroke={GOLD} strokeWidth="1.1" strokeLinecap="round" />
        </g>
      ))}
    </>
  ),
  // 17 The Star: one great star and seven lesser ones above a kneeling figure pouring water
  17: (
    <>
      {star8(50, 46, 13)}
      <circle cx="50" cy="46" r="3" {...fillIvory} />
      {[[24, 36], [76, 36], [18, 56], [82, 56], [32, 70], [68, 70], [50, 26]].map(([x, y], i) => star8(x, y, 3.2, i))}
      {hills("M14 100Q30 94 44 100T86 96V130H14Z", 0.5)}
      <path d="M30 92Q40 84 52 92L58 108L28 108Z" {...fillGold} />
      <path d="M46 90Q54 96 58 108L46 108Z" {...fillShade} opacity="0.7" />
      <circle cx="36" cy="82" r="4.6" {...fillIvory} />
      <path d="M30 92L24 108" stroke={GOLD} strokeWidth="2" />
      <g transform="translate(28 96) rotate(-35)">{EMBLEM.Cups(0.8)}</g>
      <g transform="translate(64 100) rotate(35)">{EMBLEM.Cups(0.8)}</g>
      <path d="M24 100Q20 108 18 114M64 104Q68 112 70 118" {...ln} />
      <path d="M14 118Q32 112 50 118T86 116M20 124Q34 119 50 124T80 122" {...ln} opacity="0.75" />
    </>
  ),
  // 18 The Moon: the moon between two towers above a winding path and the pool
  18: (
    <>
      {Array.from({ length: 16 }, (_, i) => {
        const a = ((i * 22.5 - 90) * Math.PI) / 180;
        return <path key={i} d={`M${50 + Math.cos(a) * 20} ${54 + Math.sin(a) * 20}L${50 + Math.cos(a) * (i % 2 ? 25 : 29)} ${54 + Math.sin(a) * (i % 2 ? 25 : 29)}`} {...(i % 2 ? ln : lnG)} />;
      })}
      <circle cx="50" cy="54" r="18" fill={GOLD} opacity="0.28" />
      <circle cx="50" cy="54" r="18" fill="none" stroke={GOLD} strokeWidth="0.8" />
      <circle cx="50" cy="54" r="17" {...fillIvory} />
      <circle cx="57.5" cy="50.5" r="14.6" fill={WINE} />
      {[[34, 76], [66, 76], [30, 64], [70, 64]].map(([x, y], i) => <path key={i} d={`M${x} ${y}q-1.5 2.8 0 4q1.5-1.4 0-4Z`} {...fillIvory} opacity="0.85" />)}
      <path d="M14 108V82L19 78L24 82V108M76 108V82L81 78L86 82V108" {...fillShade} />
      <path d="M14 108V82L19 78L24 82V108M76 108V82L81 78L86 82V108" fill="none" stroke={GOLD} strokeWidth="0.8" />
      <path d="M34 124Q58 116 46 108Q32 100 54 92Q60 88 50 84" fill="none" stroke={GOLD_L} strokeWidth="2" strokeLinecap="round" opacity="0.9" />
      <path d="M22 120Q36 114 50 120T78 118" {...ln} opacity="0.6" />
      <ellipse cx="56" cy="119" rx="3.4" ry="1.8" {...fillRose} />
      <path d="M52.6 118L50 115M59.4 118L62 115" {...ln} />
    </>
  ),
  // 19 The Sun: a radiant sun with a calm face, two children dancing hand in hand among sunflowers
  19: (
    <>
      {sun(50, 44, 14, 26, 1.7, true)}
      <path d="M44 64L38 90M56 64L62 90M38 62L27 84M62 62L73 84M50 64V80" {...ln} opacity="0.45" strokeDasharray="1.6 1.4" />
      {[-2, -1, 0, 1, 2].map((k) => <path key={k} d={`M${50 + k * 8} ${72 + Math.abs(k) * 2.4}q-1.5 2.6 0 3.8q1.5-1.2 0-3.8Z`} {...fillIvory} />)}
      <path d="M22 118C22 104 20 92 22 82M78 118C78 104 80 92 78 82" {...lnG} />
      {sunflower(22, 76, 6)}
      {sunflower(78, 76, 6)}
      <path d="M22 100Q14 96 13 90Q20 91 22 98M78 100Q86 96 87 90Q80 91 78 98" {...fillGold} />
      {wing(37, 94, 0.3, -1)}
      {wing(63, 94, 0.3, 1)}
      {robe(37, 84, 30, { halo: false })}
      {robe(63, 84, 30, { halo: false })}
      {arm(37, 92, 50, 86)}
      {arm(63, 92, 50, 86)}
      <path d="M50 118V104M50 104Q42 100 40 94Q47 94 50 102M50 106Q58 102 60 96Q53 96 50 104" {...lnG} />
      {sunflower(50, 97, 4.6)}
      <path d="M14 122Q22 114 30 120Q36 125 42 119M58 119Q64 125 70 120Q78 114 86 122" {...ln} />
      <path d="M30 120a2.6 2.6 0 1 1-2.6 2.6M70 120a2.6 2.6 0 1 0 2.6 2.6" {...ln} />
    </>
  ),
  // 20 Judgement: the archangel's trumpet over the clouds, the dead rising in their coffins
  20: (
    <>
      <path d="M14 82Q22 72 32 80Q40 68 50 78Q60 68 68 80Q78 72 86 82V92H14Z" {...fillShade} opacity="0.55" />
      {wing(50, 52, 0.8, 1)}
      {wing(50, 52, 0.8, -1)}
      {robe(50, 38, 38, { halo: true, ivoryRobe: true })}
      <path d="M56 54L80 46L84 50L78 56Z" {...fillGold} />
      <path d="M80 46L84 50" stroke={GOLD_L} strokeWidth="1" />
      <path d="M72 50V62H62V51Z" {...fillRose} />
      <path d="M72 51H62M67 51V62" stroke={IVORY} strokeWidth="0.6" />
      {arm(50, 56, 60, 54)}
      {[24, 50, 76].map((x, i) => (
        <g key={i}>
          <path d={`M${x - 10} 108H${x + 10}L${x + 8} 122H${x - 8}Z`} {...fillShade} />
          <path d={`M${x - 10} 108H${x + 10}`} {...lnG} />
          <circle cx={x} cy="98" r="2.6" {...fillIvory} />
          <path d={`M${x} 101V110M${x - 6} 94L${x} 102L${x + 6} 94`} stroke={GOLD} strokeWidth="1.5" strokeLinecap="round" fill="none" />
        </g>
      ))}
    </>
  ),
  // 21 The World: a dancer in the laurel wreath, with the four living creatures at the corners
  21: (
    <>
      {Array.from({ length: 28 }, (_, i) => {
        const a = (i * 360) / 28;
        const rad = (a * Math.PI) / 180;
        const x = 50 + Math.cos(rad) * 24, y = 76 + Math.sin(rad) * 34;
        return <ellipse key={i} cx={x} cy={y} rx="3.2" ry="1.4" transform={`rotate(${a + 90} ${x} ${y})`} {...fillGold} opacity={i % 2 ? 0.85 : 1} />;
      })}
      <ellipse cx="50" cy="76" rx="21" ry="30" {...ln} opacity="0.6" />
      <path d="M44 56Q50 52 56 56L54 80Q50 94 46 80Z" {...fillGold} />
      <path d="M50 54L54 56L54 80Q52 90 50 94Z" {...fillShade} opacity="0.7" />
      <circle cx="50" cy="52" r="3.4" {...fillIvory} />
      <path d="M44 62Q32 66 38 78M56 62Q70 58 60 74" fill="none" stroke={ROSE} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M46 86L40 96M54 84L62 92" stroke={GOLD} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M36 56L32 52M66 94L70 98" stroke={IVORY} strokeWidth="1.2" strokeLinecap="round" />
      {/* angel, eagle, lion, bull */}
      <g transform="translate(22 38)"><circle r="5" fill="none" stroke={GOLD} strokeWidth="0.7" /><circle cy="-1" r="1.6" {...fillIvory} /><path d="M-3 3Q0 0 3 3" {...lnG} /></g>
      <g transform="translate(78 38)"><circle r="5" fill="none" stroke={GOLD} strokeWidth="0.7" /><path d="M-4 1Q-2 -3 0 0Q2 -3 4 1Q2 0 0 3Q-2 0 -4 1Z" {...fillGold} /></g>
      <g transform="translate(22 116)"><circle r="5" fill="none" stroke={GOLD} strokeWidth="0.7" /><circle r="1.8" {...fillGold} />{Array.from({ length: 8 }, (_, i) => <path key={i} d={`M0 0L${Math.cos((i * 45 * Math.PI) / 180) * 3.8} ${Math.sin((i * 45 * Math.PI) / 180) * 3.8}`} {...lnG} strokeWidth="0.8" />)}</g>
      <g transform="translate(78 116)"><circle r="5" fill="none" stroke={GOLD} strokeWidth="0.7" /><circle cy="1" r="1.7" {...fillGold} /><path d="M-3.4 -1.4Q-2.6 -4 0 -2.8Q2.6 -4 3.4 -1.4" {...lnG} /></g>
    </>
  ),
};

// ─── Minor Arcana: pip layouts and court cards ───────────────────────────────

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 78]],
  2: [[50, 52], [50, 104]],
  3: [[50, 46], [50, 78], [50, 110]],
  4: [[35, 56], [65, 56], [35, 100], [65, 100]],
  5: [[35, 56], [65, 56], [50, 78], [35, 100], [65, 100]],
  6: [[35, 50], [65, 50], [35, 78], [65, 78], [35, 106], [65, 106]],
  7: [[35, 50], [65, 50], [50, 64], [35, 78], [65, 78], [35, 106], [65, 106]],
  8: [[35, 50], [65, 50], [50, 64], [35, 78], [65, 78], [50, 92], [35, 106], [65, 106]],
  9: [[35, 46], [65, 46], [35, 66], [65, 66], [50, 78], [35, 90], [65, 90], [35, 110], [65, 110]],
  10: [[35, 46], [65, 46], [50, 56], [35, 66], [65, 66], [35, 90], [65, 90], [50, 100], [35, 110], [65, 110]],
};

const minorMotif = (card: TarotCard): ReactNode => {
  const suit = card.suit || "Wands";
  const e = EMBLEM[suit] || EMBLEM.Wands;
  const n = card.number === "A" ? 1 : parseInt(card.number, 10);
  if (n >= 1 && n <= 10) {
    const scale = n === 1 ? 2.4 : n <= 3 ? 1.6 : n <= 6 ? 1.35 : 1.05;
    return (
      <>
        <circle cx="50" cy="78" r="34" fill="none" stroke={GOLD} strokeWidth="0.6" opacity="0.35" />
        <circle cx="50" cy="78" r="30" fill="none" stroke={GOLD_L} strokeWidth="0.4" strokeDasharray="1 2.4" opacity="0.5" />
        {n === 1 && Array.from({ length: 16 }, (_, i) => {
          const a = ((i * 22.5) * Math.PI) / 180;
          return <path key={i} d={`M${50 + Math.cos(a) * 22} ${78 + Math.sin(a) * 22}L${50 + Math.cos(a) * (i % 2 ? 27 : 32)} ${78 + Math.sin(a) * (i % 2 ? 27 : 32)}`} {...(i % 2 ? ln : lnG)} />;
        })}
        {PIPS[n].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y}) ${suit === "Swords" && n > 1 ? "" : ""}`}>{e(scale)}</g>)}
      </>
    );
  }
  // Court cards: a tall crowned figure with the suit's emblem, framed by pillars (King, Queen) or a banner pole (Page, Knight)
  const kind = card.number === "Page" ? "page" : card.number === "Knt" ? "knight" : card.number === "Qn" ? "queen" : "king";
  const h = kind === "page" ? 66 : 74;
  const top = 119 - h;
  return (
    <>
      {hills("M12 100L28 84L42 94L58 78L74 92L88 82V130H12Z", 0.5)}
      {(kind === "king" || kind === "queen") && (
        <>
          {column(22, 40, 116, 7)}
          {column(78, 40, 116, 7)}
          <path d="M22 40Q50 22 78 40" {...lnG} />
        </>
      )}
      {kind === "king" && <path d="M34 62H66V119H34Z" fill={WINE} stroke={GOLD} strokeWidth="0.7" />}
      {(kind === "page" || kind === "knight") && <path d="M24 118V44M24 46L40 50L24 56Z" {...lnG} />}
      {robe(50, top, h, { ivoryRobe: kind === "queen" })}
      {kind === "king" && <path d={`M42 ${top + 4}L43.5 ${top - 5}L47 ${top}L50 ${top - 7}L53 ${top}L56.5 ${top - 5}L58 ${top + 4}Z`} {...fillIvory} />}
      {kind === "queen" && <path d={`M43 ${top + 3}L44.6 ${top - 4}L47.4 ${top}L50 ${top - 5}L52.6 ${top}L55.4 ${top - 4}L57 ${top + 3}Z`} {...fillIvory} />}
      {kind === "knight" && <path d={`M42.5 ${top + 4}Q50 ${top - 6} 57.5 ${top + 4}ZM50 ${top - 4}Q57 ${top - 11} 62 ${top - 5}`} {...fillIvory} />}
      {kind === "page" && <path d={`M43 ${top + 3}Q50 ${top - 6} 57 ${top + 3}Z`} {...fillIvory} />}
      {arm(50, top + h * 0.3, 67, top + h * 0.46)}
      <g transform={`translate(69 ${top + h * 0.4})`}>{e(1.7)}</g>
      {kind === "knight" && <path d={`M14 118Q24 ${119 - 24} 38 ${119 - 16}L36 118Z`} {...fillGold} />}
    </>
  );
};

export interface TarotArtProps {
  card: TarotCard;
  className?: string;
}

/**
 * Engraved illustrations for the 22 Major Arcana and the Ace to Ten of every suit live in /images/tarot/deck (gold on a transparent
 * ground, one file per card). The four court cards per suit have no picture yet and use the drawn scene below.
 */
const deckAsset = (card: TarotCard): string | null => {
  if (card.arcana === "major") return `/images/tarot/deck/major-${String(card.id).padStart(2, "0")}.webp`;
  const n = card.number === "A" ? 1 : parseInt(card.number, 10);
  return n >= 1 && n <= 10 && card.suit ? `/images/tarot/deck/${card.suit.toLowerCase()}-${n}.webp` : null;
};

/** A spiral curl as a polyline, opening towards `dir`. */
export const curl = (cx: number, cy: number, r: number, dir: 1 | -1 = 1, rot = 0): string => {
  const pts: string[] = [];
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 3.2 + rot;
    const rr = r * (1 - i / 34);
    pts.push(`${(cx + dir * Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`);
  }
  return `M${pts.join("L")}`;
};

/** The two braided vine lines that run down each side of the frame. */
export const vine = (phase: number, side: 1 | -1): string => {
  const pts: string[] = [];
  for (let y = 18; y <= 124; y += 2) {
    const x = 7.4 + 2.3 * Math.sin(y / 8.5 + phase);
    pts.push(`${(side === 1 ? x : 100 - x).toFixed(2)} ${y}`);
  }
  return `M${pts.join("L")}`;
};

/** Full-bleed card artwork. Scales to its parent via `preserveAspectRatio="xMidYMid slice"`. */
const TarotArt = ({ card, className }: TarotArtProps) => {
  const { t } = useTranslation();
  const isMajor = card.arcana === "major";
  const src = deckAsset(card);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const useImage = !!src && !failed;
  const motif = isMajor ? MOTIFS[card.id] : minorMotif(card);
  const suitEmblem = card.suit ? EMBLEM[card.suit] : undefined;
  const uid = `ta-${card.id}`;
  return (
    <svg
      className={`tarot-art ${className ?? ""}`}
      viewBox="0 0 100 150"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={t("tarot.art.cardAria", { name: tarotCardName(t, card) })}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
    >
      <defs>
        <radialGradient id={`${uid}-card`} cx="50%" cy="46%" r="70%">
          <stop offset="0%" stopColor="#1B130B" />
          <stop offset="70%" stopColor="#0D0906" />
          <stop offset="100%" stopColor="#070504" />
        </radialGradient>
        <pattern id="tarot-hatch" width="1.7" height="1.7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V1.7" stroke={GOLD} strokeWidth="0.32" opacity="0.7" />
        </pattern>
        <clipPath id={`${uid}-in`}><rect x="11" y="16" width="78" height="107" rx="3" /></clipPath>
      </defs>

      <rect width="100" height="150" fill={`url(#${uid}-card)`} />

      {/* Art Nouveau frame: a fine outer line, two braided vines down each side, curled corners and a title cartouche */}
      <rect x="2" y="2" width="96" height="146" rx="7" fill="none" stroke={GOLD} strokeWidth="1.1" />
      <rect x="3.7" y="3.7" width="92.6" height="142.6" rx="5.6" fill="none" stroke={GOLD} strokeWidth="0.3" opacity="0.7" />
      {([1, -1] as const).map((side) => (
        <g key={side} fill="none" stroke={GOLD} strokeLinecap="round">
          <path d={vine(0, side)} strokeWidth="0.55" />
          <path d={vine(Math.PI, side)} strokeWidth="0.55" opacity="0.85" />
          {[34, 62, 90].map((y) => (
            <path key={y} d={curl(side === 1 ? 10.2 : 89.8, y, 2.6, side, y)} strokeWidth="0.45" />
          ))}
          <path d={curl(side === 1 ? 10 : 90, 12.5, 3.4, side, 0.6)} strokeWidth="0.55" />
        </g>
      ))}
      <path d="M20 8.4H33M67 8.4H80" fill="none" stroke={GOLD} strokeWidth="0.5" strokeLinecap="round" />
      <path d={curl(35.2, 8.4, 2.2, -1, 0)} fill="none" stroke={GOLD} strokeWidth="0.45" />
      <path d={curl(64.8, 8.4, 2.2, 1, 0)} fill="none" stroke={GOLD} strokeWidth="0.45" />

      {/* the illustration */}
      <rect x="11" y="16" width="78" height="107" rx="3" fill="none" stroke={GOLD} strokeWidth="0.3" opacity="0.55" />
      <g clipPath={`url(#${uid}-in)`}>
        {[[20, 24], [80, 22], [30, 20], [70, 30], [16, 50], [84, 52], [48, 20], [24, 110], [76, 112]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 0.7 : 0.45} fill={GOLD_L} opacity="0.7" />
        ))}
        {useImage ? (
          <>
            {isMajor ? (
              <image href={src!} x="11" y="16" width="78" height="107" preserveAspectRatio="xMidYMid meet" onError={() => setFailed(true)} />
            ) : (
              <>
                <image href={src!} x="11" y="33" width="78" height="73" preserveAspectRatio="xMidYMid meet" onError={() => setFailed(true)} />
                {[26, 113].map((y) => (
                  <g key={y}>
                    <path d={`M20 ${y}H40M60 ${y}H80`} stroke={GOLD} strokeWidth="0.45" strokeLinecap="round" />
                    <path d={`M40 ${y}L41.6 ${y - 1.4}M60 ${y}L58.4 ${y - 1.4}`} stroke={GOLD} strokeWidth="0.4" strokeLinecap="round" />
                    {suitEmblem && <g transform={`translate(50 ${y})`}>{suitEmblem(0.62)}</g>}
                  </g>
                ))}
              </>
            )}
          </>
        ) : motif}
      </g>

      {/* title cartouche: the title is set here by the card components */}
      <rect x="13" y="127" width="74" height="18.4" rx="9.2" fill={WINE} stroke={GOLD} strokeWidth="0.8" />
      <rect x="14.8" y="128.8" width="70.4" height="14.8" rx="7.4" fill="none" stroke={GOLD} strokeWidth="0.25" opacity="0.6" />
    </svg>
  );
};

export default TarotArt;
