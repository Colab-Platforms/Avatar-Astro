import "./PalmReadingLoader.css";

interface PalmReadingLoaderProps {
  /** Caption under the animation. */
  label?: string;
  testId?: string;
}

/**
 * Palmistry-specific loader: the three principal lines (heart, head, life) draw themselves in sequence,
 * over and over, while the reading is being written. Presentation only — CSS-animated, dependency-free,
 * with a reduced-motion fallback. Rendered in place inside the report (not a full-screen takeover).
 */
export default function PalmReadingLoader({ label, testId = "palm-reading-loader" }: PalmReadingLoaderProps) {
  return (
    <div className="palm-loader" data-testid={testId} role="status" aria-live="polite">
      <svg className="palm-loader-svg" viewBox="0 0 160 160" aria-hidden="true">
        <path className="palm-loader-frame" d="M48 18 Q20 24 22 70 Q17 122 56 142 Q98 152 122 120 Q142 94 136 54 Q132 20 94 19 Z" />
        <path className="palm-loader-line palm-loader-heart" pathLength={1} d="M26 56 C62 40 102 42 136 58" />
        <path className="palm-loader-line palm-loader-head"  pathLength={1} d="M30 82 C66 79 102 87 132 98" />
        <path className="palm-loader-line palm-loader-life"  pathLength={1} d="M52 44 C35 70 39 112 72 136" />
      </svg>
      {label && <p className="palm-loader-label">{label}</p>}
    </div>
  );
}
