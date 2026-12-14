/**
 * Flowing wave edge for a section. Place it as the first child of a `relative` section: it sits just ABOVE the
 * section's top edge (or just below its bottom edge with `flip`) and is filled with the section's own colour, so the
 * section appears to have a curved edge instead of a straight one. Pure SVG, scales with the width, no layout cost
 * (absolutely positioned, pointer-events none, clipped so it can never cause horizontal overflow).
 *
 * Several different shapes are provided so neighbouring dividers never repeat. `animated` adds one extra, fainter
 * wave drifting very slowly behind (used by the footer); it is switched off under prefers-reduced-motion.
 */

export type WaveVariant = "a" | "b" | "c" | "footer";
export type WaveTone = "blush" | "burgundy";

// Each path fills the area BELOW its curve, in a 1440 x 120 box.
const PATHS: Record<WaveVariant, string> = {
  a: "M0 70C240 10 480 110 760 70C1040 30 1240 20 1440 64V120H0Z",
  b: "M0 30C180 80 420 100 700 60C980 20 1240 10 1440 70V120H0Z",
  c: "M0 60C300 100 560 20 860 55C1100 80 1280 100 1440 40V120H0Z",
  footer: "M0 82C160 50 330 24 540 40C760 58 940 112 1180 96C1300 88 1380 66 1440 48V120H0Z",
};
// A faint second layer for the animated version: one period every 1440 units, repeated, so it loops without a seam.
const DRIFT = "M0 68C240 36 480 100 720 72C960 44 1200 98 1440 68C1680 36 1920 100 2160 72C2400 44 2640 98 2880 68V120H0Z";

// The blush tone is the section tint (rgba) so the wave and the section background are the same colour.
export const BLUSH_TINT = "rgba(245, 220, 208, 0.5)";
const FILL: Record<WaveTone, string> = { blush: BLUSH_TINT, burgundy: "#54202E" };

const CSS = `
@keyframes wd-drift { to { transform: translateX(-50%); } }
.wd-drift { animation: wd-drift 70s linear infinite; will-change: transform; }
@media (prefers-reduced-motion: reduce) { .wd-drift { animation: none; } }
`;

export default function WaveDivider({
  variant = "a",
  tone = "blush",
  flip = false,
  animated = false,
}: {
  variant?: WaveVariant;
  tone?: WaveTone;
  /** Put the wave under the section instead of above it (mirrored). */
  flip?: boolean;
  animated?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      data-testid="wave-divider"
      className={`pointer-events-none absolute inset-x-0 h-[clamp(36px,5.5vw,84px)] overflow-hidden ${flip ? "top-full -scale-y-100" : "bottom-full"}`}
      // one device pixel of overlap hides any hairline seam between the wave and the section
      style={{ marginTop: flip ? -1 : undefined, marginBottom: flip ? undefined : -1 }}
    >
      {animated && (
        <>
          <style>{CSS}</style>
          <svg viewBox="0 0 2880 120" preserveAspectRatio="none" className="wd-drift absolute bottom-0 left-0 h-full w-[200%]">
            <path d={DRIFT} fill="#722E40" fillOpacity="0.9" />
          </svg>
        </>
      )}
      <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <path d={PATHS[variant]} fill={FILL[tone]} />
      </svg>
    </div>
  );
}
