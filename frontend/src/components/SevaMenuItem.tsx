/**
 * The inside of one navigation dropdown entry (Astrology Seva, Inner Voice, Books & Mantras): icon, name and, where the name carries one, its secondary label.
 * Used by the desktop dropdown and the mobile accordion, so both read the same. Names and routes come from the feature catalog.
 */
import { Activity, ArrowRight, Baby, BookOpen, CalendarClock, Car, Gem, Hand, Hash, Heart, Layers, MessageCircleHeart, Music2, Orbit, Route, ScrollText, Sparkles, Sun, type LucideIcon } from "lucide-react";
import "./sevaMenu.css";

const ICONS: Record<string, LucideIcon> = {
  "/tarot": Layers,
  "/zodiac": Sun,
  "/birth-chart": Orbit,
  "/compatibility": Heart,
  "/palm-reading": Hand,
  "/ratna-jyotish": Gem,
  "/name-destiny-report": Hash,
  "/baby-name-jyotish": Baby,
  "/lucky-vehicle-number": Car,
  "/muhurat-finder": CalendarClock,
  // Inner Voice
  "/inner-voice": Sparkles,
  "/inner-voice/chat": MessageCircleHeart,
  "/inner-voice/dashboard": Activity,
  "/inner-voice/future-path": Route,
  "/inner-voice/wisdom": ScrollText,
  // Books & Mantras
  "/devotion/books": BookOpen,
  "/devotion/mantras-chants": Music2,
};

/** "Hasta Rekha (Palmistry)" -> ["Hasta Rekha", "Palmistry"]. A name without a bracketed part comes back alone. */
export const splitFeatureName = (name: string): [string, string | null] => {
  const m = /^(.*?)\s*[(（]([^()（）]+)[)）]\s*$/.exec(name);
  return m && m[1] ? [m[1], m[2]] : [name, null];
};

export const SevaMenuItem = ({ path, name }: { path: string; name: string }) => {
  const Icon = ICONS[path] ?? Sparkles;
  const [primary, secondary] = splitFeatureName(name);
  return (
    <>
      <span className="seva-icon" aria-hidden="true">
        <Icon size={17} strokeWidth={1.8} />
      </span>
      <span className="seva-label">
        {primary}
        {/* The separator stays with its label, so a long name never leaves a dot at the end of a line. */}
        {secondary && (
          <>
            {" "}
            <span className="seva-secondary">· {secondary}</span>
          </>
        )}
      </span>
      <ArrowRight className="seva-arrow" size={15} aria-hidden="true" />
    </>
  );
};
