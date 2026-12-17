import "./hero.css";

/** A few sparks in the open sky (upper right, clear of the woman), laid out once with fixed numbers so nothing differs between renders. */
const SPARKS = Array.from({ length: 10 }, (_, i) => {
  const r = (n: number) => { const x = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
  return { x: 48 + r(1) * 40, y: 6 + r(2) * 32, d: 11 + r(3) * 9, delay: -r(4) * 18, dx: (r(5) - 0.5) * 36 };
});

/**
 * The hero painting as layers: the photograph (its wheel line-work smoothed away) with the zodiac wheel turning on its own layer above it.
 * The woman, temple, planets and landscape never move; the extras are only a soft sun shimmer, a wheel glow and a few sparks in the sky.
 */
const HeroScene = ({ still = false }: { still?: boolean }) => (
  <div className="hs-stage" aria-hidden="true">
    <img
      className="hs-bg" src="/images/hero/mybhagya-hero-base.webp" alt="" width={1672} height={941}
      decoding="async" {...{ fetchpriority: "high" }}
    />
    {/* the wheel's line-work only: one slow turn about its own centre */}
    <img className="hs-wheel" src="/images/hero/mybhagya-wheel.png" alt="" width={296} height={296} decoding="async" />
    {!still && (
      <>
        <div className="hs-sun hs-sun-main" />
        <div className="hs-sun hs-sun-low" />
        <div className="hs-wheel-glow" />
        {SPARKS.map((s, i) => (
          <span key={i} className="hs-spark" style={{ left: `${s.x}%`, top: `${s.y}%`, ["--d" as string]: `${s.d}s`, ["--delay" as string]: `${s.delay}s`, ["--dx" as string]: `${s.dx}px` }} />
        ))}
      </>
    )}
  </div>
);

export default HeroScene;
