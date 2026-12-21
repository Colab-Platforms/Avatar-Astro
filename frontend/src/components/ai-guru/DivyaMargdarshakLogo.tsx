/**
 * The Divya Margdarshak logo (lotus and Om in burgundy, champagne gold and ivory), cut out on a transparent background.
 * "mark" is the lotus alone, for the small sidebar and header placements; "emblem" adds the soft ring and shadow, for the welcome screen.
 * Pass `height` for a fixed size, or size it with CSS (`width: auto` keeps the proportions).
 */
const LOGOS = {
  mark: { src: "/images/divya-margdarshak/divya-margdarshak-mark.webp", width: 300, height: 197 },
  emblem: { src: "/images/divya-margdarshak/divya-margdarshak-emblem.webp", width: 420, height: 386 },
} as const;

interface Props {
  variant?: keyof typeof LOGOS;
  /** Rendered height in px; the width follows the image proportions. */
  height?: number;
  className?: string;
}

export const DivyaMargdarshakLogo = ({ variant = "mark", height, className = "" }: Props) => {
  const l = LOGOS[variant];
  return (
    <img
      src={l.src}
      alt=""
      aria-hidden="true"
      width={l.width}
      height={l.height}
      decoding="async"
      draggable={false}
      className={`block max-w-none select-none ${className}`}
      style={height ? { height, width: "auto" } : undefined}
    />
  );
};

export default DivyaMargdarshakLogo;
