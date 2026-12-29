import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import "./kundaliArt.css";

const serif = { fontFamily: "Cinzel, Georgia, serif" } as const;
const WRAP = "mx-auto w-full max-w-[1680px] px-6 lg:px-12";

const Star = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#B96F58]" fill="currentColor" aria-hidden="true"><path d="M12 1l2.4 8.6L23 12l-8.6 2.4L12 23l-2.4-8.6L1 12l8.6-2.4z" /></svg>
);

function Head({ id, title, children, align = "center" }: { id: string; title: string; children?: ReactNode; align?: "center" | "left" }) {
  const mid = align === "center";
  return (
    <div className={`mb-8 max-w-3xl ${mid ? "mx-auto text-center" : ""}`}>
      <h2 id={id} className="text-[clamp(1.5rem,1.1rem+1.6vw,2.2rem)] font-semibold leading-[1.2] tracking-[0.01em] text-[#54202E] [text-wrap:balance]" style={serif}>{title}</h2>
      <div aria-hidden="true" className={`mt-3 flex max-w-[16rem] items-center gap-3 ${mid ? "mx-auto" : ""}`}>
        <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#D9A38F]" /><Star /><span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#D9A38F]" />
      </div>
      {children && <p className="mt-4 text-base leading-relaxed text-[#805B58] sm:text-[1.0625rem]">{children}</p>}
    </div>
  );
}

/** A static North Indian chart used for teaching: the houses are numbered and the Lagna (house 1) is marked. No personal data. */
function ChartDiagram() {
  const C = 200, S = 150;
  const H = [
    [0, -0.5], [-0.5, -0.833], [-0.833, -0.5], [-0.5, 0], [-0.833, 0.5], [-0.5, 0.833],
    [0, 0.5], [0.5, 0.833], [0.833, 0.5], [0.5, 0], [0.833, -0.5], [0.5, -0.833],
  ];
  return (
    <svg role="img" aria-label="A North Indian birth chart with its twelve houses numbered; house 1 at the top is the Lagna" viewBox="0 0 400 400" className="h-auto w-full" fill="none">
      <defs>
        <radialGradient id="kl-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#E5C477" stopOpacity="0.4" /><stop offset="1" stopColor="#E5C477" stopOpacity="0" /></radialGradient>
        <linearGradient id="kl-face" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFF4EC" /><stop offset="1" stopColor="#F5DCD0" /></linearGradient>
      </defs>
      <circle cx={C} cy={C} r="196" fill="url(#kl-glow)" />
      <circle cx={C} cy={C} r="190" stroke="#C69A4A" strokeWidth="0.8" strokeOpacity="0.5" strokeDasharray="1.5 5" />
      <rect x={C - S} y={C - S} width={S * 2} height={S * 2} fill="url(#kl-face)" stroke="#C69A4A" strokeWidth="1.6" />
      <path d={`M${C - S} ${C - S}L${C + S} ${C + S}M${C + S} ${C - S}L${C - S} ${C + S}`} stroke="#C69A4A" strokeWidth="1.1" />
      <path d={`M${C} ${C - S}L${C + S} ${C}L${C} ${C + S}L${C - S} ${C}Z`} stroke="#C69A4A" strokeWidth="1.1" />
      <path d={`M${C} ${C - S}L${C + S / 2} ${C - S / 2}L${C} ${C}L${C - S / 2} ${C - S / 2}Z`} fill="#E5C477" fillOpacity="0.32" />
      <g fill="#54202E" textAnchor="middle" dominantBaseline="central" style={{ fontFamily: "Cinzel, Georgia, serif" }}>
        {H.map(([x, y], i) => <text key={i} x={C + x * S} y={C + y * S} fontSize="17" fontWeight="600" fillOpacity={i === 0 ? 1 : 0.7}>{i + 1}</text>)}
        <text x={C} y={C - S * 0.5 - 24} fontSize="10.5" letterSpacing="1.2" fill="#8A5E22" fontWeight="600">LAGNA</text>
      </g>
      <circle cx={C} cy={C} r="5" fill="#C69A4A" />
    </svg>
  );
}

const CONCEPTS = [
  { title: "Lagna (Ascendant)", text: "The sign rising on the eastern horizon at the moment of birth. It becomes the 1st house and sets the frame for every other house in the chart." },
  { title: "Rashi (Moon Sign)", text: "The sidereal sign the Moon occupied. In Indian astrology the Janma Rashi (Chandra Rashi) is the main sign, traditionally linked with the mind and temperament." },
  { title: "Nakshatra", text: "The lunar mansion of the Moon, one of 27 divisions of the zodiac, each split into four padas. It refines the Moon sign." },
  { title: "Planetary Positions", text: "Where the nine grahas stand, by sign and by house. Their placements are what a Vedic astrologer reads together." },
];

export function KundaliUnderstand() {
  return (
    <section aria-labelledby="kl-und-h" className="py-[var(--space-section-half)]">
      <div className={`${WRAP} grid items-center gap-10 lg:grid-cols-[42fr_58fr] lg:gap-16`}>
        <div className="mx-auto w-full max-w-[26rem] lg:max-w-[34rem]"><ChartDiagram /></div>
        <div>
          <Head id="kl-und-h" title="Understand Your Janma Kundali" align="left">
            A birth chart is a map of the sky for the moment and place you were born. It places the signs, the Moon&rsquo;s lunar mansion and the planets into twelve houses, and Vedic astrology reads these together. The four ideas below are the foundation.
          </Head>
          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {CONCEPTS.map((c, i) => (
              <div key={c.title} className="border-t border-[#D9A38F]/60 pt-3">
                <dt className="text-[17px] font-semibold text-[#54202E]" style={serif}><span aria-hidden="true" className="mr-2 text-[#B96F58]">{String(i + 1).padStart(2, "0")}</span>{c.title}</dt>
                <dd className="mt-1.5 text-[14.5px] leading-relaxed text-[#805B58]">{c.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

const HOUSES: [string, string][] = [
  ["Tanu Bhava", "The self: body, appearance and overall temperament. This is the Lagna house."],
  ["Dhana Bhava", "Family, speech, food and accumulated resources."],
  ["Sahaja Bhava", "Siblings, courage, effort and skills with the hands."],
  ["Sukha Bhava", "Home, mother, inner peace, property and early education."],
  ["Putra Bhava", "Children, creativity, learning and the intellect."],
  ["Ripu Bhava", "Daily work, service, health habits and obstacles to overcome."],
  ["Kalatra Bhava", "Marriage, partnerships and close one-to-one relationships."],
  ["Ayu Bhava", "Transformation, the hidden or inherited, and longevity."],
  ["Dharma Bhava", "Fortune, higher learning, teachers and a person’s sense of dharma."],
  ["Karma Bhava", "Career, public standing and the work a person takes up."],
  ["Labha Bhava", "Gains, friendships, networks and the fulfilment of aspirations."],
  ["Vyaya Bhava", "Expenses, solitude, foreign lands and spiritual release."],
];

export function KundaliHouses() {
  return (
    <section aria-labelledby="kl-houses-h" className="bg-gradient-to-b from-transparent via-[#F5DCD0]/45 to-transparent py-[var(--space-section-half)]">
      <div className={WRAP}>
        <Head id="kl-houses-h" title="The 12 Houses of Vedic Astrology">
          Each house stands for an area of life. The meanings are traditional, and they show where a planet&rsquo;s influence is read, not what will happen.
        </Head>
        <ol className="grid gap-x-10 gap-y-0 sm:grid-cols-2 lg:grid-cols-3">
          {HOUSES.map(([name, text], i) => (
            <li key={name} className="kl-house group flex gap-4 border-t border-[#D9A38F]/60 px-1 py-4">
              <span className="kl-house-n flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#C69A4A]/70 bg-[#FFF4EC] text-xl font-semibold text-[#54202E]" style={serif}>{i + 1}</span>
              <div>
                <h3 className="text-[17px] font-semibold leading-snug text-[#54202E]" style={serif}>{name}</h3>
                <p className="mt-1 text-[14.5px] leading-relaxed text-[#805B58]">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const GRAHAS: { file: string; name: string; en: string; text: string }[] = [
  { file: "surya", name: "Surya", en: "Sun", text: "The soul, vitality, authority and the father." },
  { file: "chandra", name: "Chandra", en: "Moon", text: "The mind, emotions, nurturing and the mother." },
  { file: "mangal", name: "Mangal", en: "Mars", text: "Energy, courage, drive and determination." },
  { file: "budh", name: "Budh", en: "Mercury", text: "Intellect, speech, learning and trade." },
  { file: "guru", name: "Guru", en: "Jupiter", text: "Wisdom, teaching, growth and good counsel." },
  { file: "shukra", name: "Shukra", en: "Venus", text: "Love, the arts, comfort and harmony." },
  { file: "shani", name: "Shani", en: "Saturn", text: "Discipline, time, responsibility and endurance." },
  { file: "rahu", name: "Rahu", en: "Ascending Lunar Node", text: "Ambition, the unconventional and worldly desire." },
  { file: "ketu", name: "Ketu", en: "Descending Lunar Node", text: "Detachment, introspection and spiritual insight." },
];

export function KundaliNavagraha() {
  const track = useRef<HTMLUListElement>(null);
  const [perView, setPerView] = useState(5);
  const [index, setIndex] = useState(0); // the left-most visible item
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const last = Math.max(0, GRAHAS.length - perView);

  const reduce = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const itemW = () => {
    const el = track.current;
    const first = el?.children[0] as HTMLElement | undefined;
    return first ? first.getBoundingClientRect().width : 0;
  };
  const goTo = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    const w = itemW();
    el.scrollTo({ left: Math.max(0, Math.min(last, i)) * w, behavior: reduce() ? "auto" : "smooth" });
  }, [last]);

  // keep the position and the number of visible items in step with the scroll and the window size
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const sync = () => {
      const w = itemW();
      if (!w) return;
      setPerView(Math.max(1, Math.round(el.clientWidth / w)));
      setIndex(Math.round(el.scrollLeft / w));
    };
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    window.addEventListener("resize", sync);
    return () => { el.removeEventListener("scroll", sync); window.removeEventListener("resize", sync); ro?.disconnect(); };
  }, []);

  // mouse dragging (touch already swipes natively through scrolling)
  const onDown = (e: RPointerEvent<HTMLUListElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    drag.current = { x: e.clientX, left: track.current!.scrollLeft, moved: false };
  };
  const onMove = (e: RPointerEvent<HTMLUListElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 4) { d.moved = true; setDragging(true); track.current!.setPointerCapture?.(e.pointerId); }
    if (d.moved) track.current!.scrollLeft = d.left - dx;
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved) { setDragging(false); const w = itemW(); goTo(Math.round(track.current!.scrollLeft / w)); }
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); goTo(index + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); goTo(index - 1); }
  };

  const arrow = "absolute top-[28%] z-10 hidden h-10 w-10 items-center justify-center rounded-full border border-[#C69A4A]/70 bg-[#FFF4EC]/95 text-[#54202E] shadow-[0_4px_14px_rgba(84,32,46,0.15)] transition-colors hover:bg-[#F5DCD0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] disabled:cursor-default disabled:opacity-35 disabled:hover:bg-[#FFF4EC] sm:flex";

  return (
    <section aria-labelledby="kl-nav-h" className="py-[var(--space-section-half)]">
      <div className={WRAP}>
        <Head id="kl-nav-h" title="Understanding the Navagraha">
          The nine grahas are the planetary influences Vedic astrology works with: the Sun, the Moon, five planets and the two lunar nodes. These are their traditional associations, the same for everyone.
        </Head>

        <div className="relative mx-auto max-w-[1360px] sm:px-12" role="group" aria-roledescription="carousel" aria-label="The nine grahas" onKeyDown={onKey}>
          <button type="button" aria-label="Previous grahas" onClick={() => goTo(index - 1)} disabled={index <= 0} className={`${arrow} left-0`}><ChevronLeft size={20} aria-hidden="true" /></button>
          <button type="button" aria-label="Next grahas" onClick={() => goTo(index + 1)} disabled={index >= last} className={`${arrow} right-0`}><ChevronRight size={20} aria-hidden="true" /></button>

          <ul
            ref={track}
            tabIndex={0}
            aria-label="Navagraha, use the arrow keys or swipe"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            className={`kl-track flex overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58]/60 ${dragging ? "cursor-grabbing select-none" : "cursor-grab snap-x snap-mandatory"}`}
          >
            {GRAHAS.map((g, i) => (
              <li key={g.file} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${GRAHAS.length}`} className="kl-graha flex w-1/2 shrink-0 snap-start flex-col items-center px-2 text-center sm:w-1/3 lg:w-1/5 lg:px-4">
                <img
                  src={`/images/navagraha/${g.file}.webp`}
                  alt={`${g.name}, the ${g.en}, shown as a traditional Vedic deity seated on a vahana`}
                  width={640}
                  height={640}
                  loading={i < 5 ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                  className="kl-graha-m pointer-events-none h-auto w-full max-w-[13rem] select-none"
                />
                <h3 className="-mt-2 text-lg font-semibold text-[#54202E] sm:text-xl" style={serif}>{g.name}</h3>
                <p className="text-[10.5px] font-semibold uppercase leading-tight tracking-[0.1em] text-[#8E4F43] sm:text-xs">{g.en}</p>
                <p className="mt-1.5 max-w-[15rem] text-[13px] leading-snug text-[#805B58] sm:text-[14px]">{g.text}</p>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex items-center justify-center gap-2" role="group" aria-label="Choose a position">
            {Array.from({ length: last + 1 }, (_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Show grahas from ${GRAHAS[i].name}`}
                aria-current={i === index ? "true" : undefined}
                onClick={() => goTo(i)}
                className={`relative h-1.5 rounded-full before:absolute before:-inset-x-1 before:-inset-y-[13px] before:content-[''] transition-all duration-300 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] ${i === index ? "w-6 bg-[#54202E]" : "w-1.5 bg-[#D9A38F] hover:bg-[#B96F58]"}`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const READ: { title: string; text: string }[] = [
  { title: "Start with the Ascendant and houses", text: "Your Lagna is the first house. The result lists your rising sign and shows the twelve houses counted whole-sign from it. This needs your exact birth time, so without it the Lagna and houses are left out rather than guessed." },
  { title: "Then your Rashi and Nakshatra", text: "Your Janma Rashi (Chandra Rashi) and Surya Rashi are the signs of your Moon and Sun. The Nakshatra and its pada show the lunar mansion of the Moon. If the Moon changes sign on your birth date and no time was given, both possibilities are shown." },
  { title: "Look at the planetary placements", text: "The chart shows where each graha stands, by sign and by house, with the Vimshottari dasha when your birth time is known. Read each placement as a traditional description of that planet in that sign and house." },
  { title: "Reading the chart itself", text: "The generated chart is drawn in the North Indian style: the top diamond is the 1st house and the houses run counter-clockwise from it. Check the Panchang details for the day of birth, and treat everything as reflection, not a forecast." },
];

export function KundaliHowToRead() {
  return (
    <section aria-labelledby="kl-read-h" className="py-[var(--space-section-half)]">
      <div className={WRAP}>
        <Head id="kl-read-h" title="How to Read Your Janma Kundali">
          These are the same four steps to follow when your result is generated.
        </Head>
        <ol className="grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
          {READ.map((r, i) => (
            <li key={r.title} className="relative border-t border-[#D9A38F]/60 pt-4">
              <span aria-hidden="true" className="absolute -top-4 left-0 flex h-8 w-8 items-center justify-center rounded-full bg-[#54202E] text-sm font-semibold text-[#FFF4EC]" style={serif}>{i + 1}</span>
              <h3 className="mt-2 text-[17px] font-semibold leading-snug text-[#54202E]" style={serif}>{r.title}</h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-[#805B58]">{r.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Everything that teaches, in order, before the FAQ. */
export default function KundaliLearn() {
  return (
    <>
      <KundaliUnderstand />
      <KundaliHouses />
      <KundaliNavagraha />
      <KundaliHowToRead />
    </>
  );
}
