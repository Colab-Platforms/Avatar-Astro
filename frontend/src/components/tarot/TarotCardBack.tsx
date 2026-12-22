import { useId } from "react";
import { curl, vine } from "./TarotArt";

/**
 * The back of a tarot card, shared by every deck on the site: a deep wine field with a fine engraved texture, the same double
 * gold border and corner ornaments as the card faces, and a symmetrical celestial design: a twelve-part mandala around a
 * sun, a crescent above and below, the phases of the moon, and two small constellations. Drawn in code, so it is sharp at
 * any size and identical on every card.
 *
 * Fill the card's box with it (it positions itself absolutely) and put `group` on the parent to get the hover sheen.
 */
export default function TarotCardBack() {
  return (
    <>
      <DrawnCardBack />
      {/* Depth: darker edges, a fine inner gold frame, and a soft sheen that crosses the card on hover. */}
      <span aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,transparent_58%,rgba(14,4,8,0.5)_100%)]" />
      <span aria-hidden className="pointer-events-none absolute inset-[3.5%] rounded-[10px] border border-[#C9A24B]/30" />
      <span aria-hidden className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#F0D9A0]/20 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full motion-reduce:hidden" />
    </>
  );
}

const GOLD = "#C9A24B";
const LIGHT = "#F0D9A0";
const BRONZE = "#8C6A3A";

/** Constellation: points joined by hairlines, with a brighter first star. */
const constellation = (pts: [number, number][], key: string) => (
  <g key={key}>
    <path d={`M${pts.map((p) => p.join(" ")).join("L")}`} fill="none" stroke={GOLD} strokeWidth="0.3" opacity="0.7" />
    {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 0 ? 1.1 : 0.7} fill={LIGHT} />)}
  </g>
);

function DrawnCardBack() {
  const id = useId().replace(/:/g, "");
  const rays = Array.from({ length: 36 }, (_, i) => i * 10);
  const petals = Array.from({ length: 12 }, (_, i) => i * 30);
  const phases = [0, 1, 2, 3, 4, 5, 6, 7];
  return (
    <svg viewBox="0 0 100 150" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden data-testid="card-back-drawn">
      <defs>
        <radialGradient id={`${id}bg`} cx="50%" cy="46%" r="75%">
          <stop offset="0%" stopColor="#6A2233" />
          <stop offset="70%" stopColor="#42142A" />
          <stop offset="100%" stopColor="#220913" />
        </radialGradient>
        <linearGradient id={`${id}gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={LIGHT} />
          <stop offset="50%" stopColor={GOLD} />
          <stop offset="100%" stopColor="#8C6A2A" />
        </linearGradient>
        <radialGradient id={`${id}sun`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF1CC" />
          <stop offset="100%" stopColor={GOLD} />
        </radialGradient>
        <pattern id={`${id}hatch`} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V3" stroke={LIGHT} strokeWidth="0.25" opacity="0.07" />
        </pattern>
      </defs>
      <rect width="100" height="150" fill={`url(#${id}bg)`} />
      <rect width="100" height="150" fill={`url(#${id}hatch)`} />

      {/* double border and corner ornaments (as on the card faces) */}
      <rect x="2" y="2" width="96" height="146" rx="5" fill="none" stroke={`url(#${id}gold)`} strokeWidth="1.3" />
      <rect x="4.6" y="4.6" width="90.8" height="140.8" rx="3" fill="none" stroke={GOLD} strokeWidth="0.35" opacity="0.8" />
      <rect x="3.7" y="3.7" width="92.6" height="142.6" rx="5.6" fill="none" stroke={GOLD} strokeWidth="0.3" opacity="0.7" />
      {([1, -1] as const).map((side) => (
        <g key={side} fill="none" stroke={GOLD} strokeLinecap="round">
          <path d={vine(0, side)} strokeWidth="0.55" />
          <path d={vine(Math.PI, side)} strokeWidth="0.55" opacity="0.85" />
          {[34, 62, 90].map((y) => <path key={y} d={curl(side === 1 ? 10.2 : 89.8, y, 2.6, side, y)} strokeWidth="0.45" />)}
          <path d={curl(side === 1 ? 10 : 90, 12.5, 3.4, side, 0.6)} strokeWidth="0.55" />
        </g>
      ))}
      <rect x="13" y="127" width="74" height="18.4" rx="9.2" fill="none" stroke={GOLD} strokeWidth="0.8" />
      <rect x="14.8" y="128.8" width="70.4" height="14.8" rx="7.4" fill="none" stroke={GOLD} strokeWidth="0.25" opacity="0.6" />
      {/* constellations in the upper and lower corners */}
      {constellation([[18, 24], [24, 29], [30, 26], [34, 33], [27, 38]], "c1")}
      {constellation([[82, 126], [76, 121], [70, 124], [66, 117], [73, 112]], "c2")}
      {constellation([[82, 26], [77, 31], [79, 38]], "c3")}
      {constellation([[18, 124], [23, 119], [21, 112]], "c4")}

      {/* crescent above, below */}
      <path d="M50 17a6 6 0 1 0 5.4 8.4a4.6 4.6 0 1 1-5.4-8.4Z" fill={`url(#${id}gold)`} transform="translate(-2.4 -1)" />
      <path d="M50 17a6 6 0 1 0 5.4 8.4a4.6 4.6 0 1 1-5.4-8.4Z" fill={`url(#${id}gold)`} transform="translate(102.4 151) rotate(180)" />

      {/* moon phases */}
      {phases.map((k) => {
        const x = 30.5 + k * 5.6;
        return (
          <g key={k}>
            <circle cx={x} cy="33" r="1.7" fill="none" stroke={GOLD} strokeWidth="0.35" />
            <circle cx={x} cy="33" r="1.7" fill={LIGHT} opacity={k === 0 || k === 7 ? 0.1 : k === 3 || k === 4 ? 0.95 : 0.5} />
            <circle cx={x} cy="117" r="1.7" fill="none" stroke={GOLD} strokeWidth="0.35" />
            <circle cx={x} cy="117" r="1.7" fill={LIGHT} opacity={k === 0 || k === 7 ? 0.1 : k === 3 || k === 4 ? 0.95 : 0.5} />
          </g>
        );
      })}

      {/* the mandala */}
      <g transform="translate(50 75)">
        <circle r="31" fill="none" stroke={GOLD} strokeWidth="0.35" strokeDasharray="0.9 1.8" opacity="0.8" />
        <circle r="28" fill="none" stroke={`url(#${id}gold)`} strokeWidth="0.9" />
        <circle r="25.4" fill="none" stroke={GOLD} strokeWidth="0.3" opacity="0.8" />
        {rays.map((a) => <line key={a} x1="0" y1="-25.4" x2="0" y2={a % 30 === 0 ? -29.6 : -27} stroke={GOLD} strokeWidth={a % 30 === 0 ? 0.6 : 0.3} transform={`rotate(${a})`} opacity="0.9" />)}
        {petals.map((a) => <path key={a} d="M0 -11 Q5 -18 0 -24 Q-5 -18 0 -11 Z" fill="none" stroke={GOLD} strokeWidth="0.5" transform={`rotate(${a})`} />)}
        {petals.map((a) => <path key={`i${a}`} d="M0 -11 Q2.4 -14.5 0 -18 Q-2.4 -14.5 0 -11 Z" fill={GOLD} opacity="0.55" transform={`rotate(${a})`} />)}
        {petals.map((a) => <circle key={`d${a}`} cx="0" cy="-27.2" r="0.6" fill={LIGHT} transform={`rotate(${a + 15})`} />)}
        <circle r="11.2" fill="none" stroke={`url(#${id}gold)`} strokeWidth="0.9" />
        <circle r="9" fill="#42142A" stroke={GOLD} strokeWidth="0.35" />
        {Array.from({ length: 16 }, (_, i) => <path key={i} d="M0 -5 L1.1 -8.2 L-1.1 -8.2 Z" fill={i % 2 ? BRONZE : GOLD} transform={`rotate(${i * 22.5})`} />)}
        <circle r="4.2" fill={`url(#${id}sun)`} />
        <circle r="1.3" fill="#42142A" opacity="0.6" />
      </g>

      {/* small stars at the cardinal points of the mandala */}
      {[[50, 40], [50, 110], [15, 75], [85, 75]].map(([x, y], i) => <path key={i} d={`M${x} ${y - 2.6}L${x + 0.7} ${y - 0.7}L${x + 2.6} ${y}L${x + 0.7} ${y + 0.7}L${x} ${y + 2.6}L${x - 0.7} ${y + 0.7}L${x - 2.6} ${y}L${x - 0.7} ${y - 0.7}Z`} fill={LIGHT} opacity="0.9" />)}
    </svg>
  );
}
