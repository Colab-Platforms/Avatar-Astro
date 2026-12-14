import { useMemo } from "react";

/**
 * The supplied Navratna artwork (a flattened 736×736 image: no separable layers) with light-only overlays.
 * Nothing in the picture is redrawn: glows, glints, rays and sparkles are CSS layers on top of it, and the
 * only moving piece of artwork is a circular copy of the zodiac ring turning slowly over the same ring
 * (gem labels, gems and the outer border never move). Positions are in artwork pixels, so they scale with it.
 */
// Transparent cut-outs of the supplied artwork (the originals are kept as navratna-wheel.png and navratna-wheel-warm.png):
// the base has the zodiac ring removed, the ring is its own layer, so the ring can turn without ghosting.
const BASE = "/images/ratna/navratna-base.png";
const RING = "/images/ratna/navratna-wheel-only.png";
const N = 736;
const pct = (v: number) => `${((v / N) * 100).toFixed(3)}%`;

// Centre of each stone on the artwork, and the colour of its glow.
const GEMS: { x: number; y: number; glow: string }[] = [
  { x: 366, y: 133, glow: "255,70,95" },   // Manikya (ruby)
  { x: 530, y: 183, glow: "205,215,70" },  // Lehsunia (cat's eye)
  { x: 595, y: 358, glow: "255,120,45" },  // Gomed (hessonite)
  { x: 530, y: 528, glow: "90,130,255" },  // Neelam (blue sapphire)
  { x: 365, y: 583, glow: "255,200,60" },  // Pukhraj (yellow sapphire)
  { x: 197, y: 528, glow: "60,220,120" },  // Panna (emerald)
  { x: 135, y: 358, glow: "255,55,55" },   // Moonga (red coral)
  { x: 200, y: 183, glow: "255,245,235" }, // Moti (pearl)
];
const GEM_R = 52; // glow radius in artwork px
const SUN = { x: 368, y: 358 };
const WHEEL_R = 146; // the turning ring: inside the golden rim, outside the sun's face
const SUN_FACE_R = 58;

// A fixed, hand-placed scatter of stars in the dark corners and gaps (never over a label).
const STARS: [number, number, number][] = [
  [60, 90, 2], [95, 40, 1.5], [150, 110, 1.5], [250, 40, 2], [455, 60, 1.5], [610, 70, 2], [690, 120, 1.5],
  [700, 250, 2], [60, 260, 1.5], [50, 440, 2], [700, 440, 1.5], [60, 640, 1.5], [150, 690, 2], [260, 680, 1.5],
  [470, 690, 2], [600, 680, 1.5], [690, 560, 2], [120, 590, 1.5], [330, 40, 1.5], [420, 700, 1.5],
];

const PARTICLES = Array.from({ length: 16 }, (_, i) => ({ r: 33 + ((i * 7) % 12), s: 0.7 + (i % 3) * 0.3, dur: 110 + ((i * 37) % 90), off: (i * 29) % 110 }));

const NavratnaVisual = ({ className = "" }: { className?: string }) => {
  const stars = useMemo(() => STARS, []);
  const wheel = (WHEEL_R * 2) / N; // fraction of the artwork the wheel layer covers
  return (
    <div className={`nv relative isolate aspect-square w-full ${className}`}>
      <img src={BASE} alt="The Navaratna gemstones with their planets around a golden zodiac wheel: Manikya (Ruby, Sun), Moti (Pearl, Moon), Moonga (Red Coral, Mars), Panna (Emerald, Mercury), Pukhraj (Yellow Sapphire, Jupiter), Heera (Diamond, Venus), Neelam (Blue Sapphire, Saturn), Gomed (Hessonite, Rahu) and Lehsunia (Cat's Eye, Ketu)." width={N} height={N} decoding="async" className="absolute inset-0 z-[1] h-full w-full select-none object-contain" draggable={false} />

      {/* the page shows through the artwork: a warm celestial glow and an ivory disc behind the wheel replace the old card */}
      <div aria-hidden="true" className="nv-halo absolute -inset-[8%]" />
      <div aria-hidden="true" className="nv-disc absolute" style={{ left: pct(SUN.x - 176), top: pct(SUN.y - 176), width: pct(352), height: pct(352) }} />

      <div aria-hidden="true" className="absolute inset-0 z-[2]">
        {/* very soft light drifting across the sky */}
        <div className="nv-drift absolute -inset-1/4" />

        {/* slow golden particles flowing round the arrangement */}
        {PARTICLES.map((q, i) => (
          <span key={i} className="nv-orbit absolute inset-0" style={{ animationDuration: `${q.dur}s`, animationDelay: `-${q.off}s`, animationDirection: i % 3 === 0 ? "reverse" : "normal" }}>
            <i className="nv-mote absolute rounded-full" style={{ left: `${50 + q.r}%`, top: "50%", width: `${q.s}%`, height: `${q.s}%`, animationDelay: `${(i * 0.7) % 5}s` }} />
          </span>
        ))}

        {/* sparkles */}
        {stars.map(([x, y, r], i) => (
          <span key={i} className="nv-star absolute rounded-full bg-[#C9963F]" style={{ left: pct(x), top: pct(y), width: pct(r * 2), height: pct(r * 2), animationDelay: `${(i * 0.83) % 6}s`, animationDuration: `${4.5 + (i % 5)}s` }} />
        ))}

        {/* the zodiac ring: a circular copy of the artwork, turning slowly; the sun's face and the rim stay still */}
        <div className="nv-wheel absolute" style={{ left: pct(SUN.x - WHEEL_R), top: pct(SUN.y - WHEEL_R), width: pct(WHEEL_R * 2), height: pct(WHEEL_R * 2) }}>
          <img src={RING} alt="" decoding="async" className="absolute max-w-none select-none" style={{ width: `${100 / wheel}%`, left: `${-((SUN.x - WHEEL_R) / (WHEEL_R * 2)) * 100}%`, top: `${-((SUN.y - WHEEL_R) / (WHEEL_R * 2)) * 100}%` }} draggable={false} />
        </div>

        {/* the sun: a golden pulse and faint rays */}
        <div className="nv-rays absolute" style={{ left: pct(SUN.x - 220), top: pct(SUN.y - 220), width: pct(440), height: pct(440) }} />
        <div className="nv-sun absolute rounded-full" style={{ left: pct(SUN.x - SUN_FACE_R * 1.5), top: pct(SUN.y - SUN_FACE_R * 1.5), width: pct(SUN_FACE_R * 3), height: pct(SUN_FACE_R * 3) }} />

        {/* each stone: its own glow, staggered, plus a slow glint sliding across its face */}
        {GEMS.map((g, i) => (
          <div key={i} className="absolute" style={{ left: pct(g.x - GEM_R), top: pct(g.y - GEM_R), width: pct(GEM_R * 2), height: pct(GEM_R * 2) }}>
            <div className="nv-glow absolute inset-[-18%] rounded-full" style={{ background: `radial-gradient(circle, rgba(${g.glow},0.5) 0%, rgba(255,196,130,0.38) 42%, rgba(255,196,130,0) 70%)`, animationDelay: `${i * 0.9}s` }} />
            <div className="absolute inset-[14%] overflow-hidden rounded-full">
              <div className="nv-glint absolute inset-y-0 w-1/2" style={{ animationDelay: `${i * 0.9 + 1.2}s` }} />
            </div>
          </div>
        ))}

      </div>
    </div>
  );
};

export default NavratnaVisual;
