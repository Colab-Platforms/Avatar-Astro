import { useState } from "react";
import WaveDivider, { BLUSH_TINT } from "@/components/WaveDivider";
import Tx from "@/i18n/Tx";
import { ChevronDown } from "lucide-react";

/** Paragraphs shown before "Read more". */
const VISIBLE = 2;

const paragraphs = [
  "Life rarely feels random once you start looking for the patterns in it — recurring seasons of change, relationships that echo old lessons, moments that arrive right when you need them. Astrology is a language for reading those patterns, connecting what's happening in your life to the larger rhythms moving above it.",
  "For thousands of years, the positions and movements of the planets have been observed and interpreted as reflections of human experience — each planet, sign, and transit carrying its own symbolism for the moods, challenges, and opportunities that shape our days.",
  "At its best, astrology isn't about prediction so much as perspective. It gives you a structured way to pause, reflect, and ask better questions about the choices in front of you — a quiet companion for self-reflection rather than a substitute for your own judgment.",
  "Your birth chart — a map of the sky at the exact moment you were born — is where this becomes personal. It translates broad planetary symbolism into insight specific to you: your tendencies, your strengths, and the themes likely to matter most across your life.",
  "This is old knowledge, carried forward across cultures and generations long before it reached us. Understanding astrology today means drawing on that long history of observation while applying it to the very modern questions we're all still asking about who we are and where we're headed.",
];

const WhyAstrologySection = () => {
  const [open, setOpen] = useState(false);
  const shown = open ? paragraphs : paragraphs.slice(0, VISIBLE);
  return (
  <section className="hl-section relative z-10 w-full" style={{ background: BLUSH_TINT }} aria-labelledby="home-why-h">
    <WaveDivider variant="b" />
    <WaveDivider variant="c" flip />
    <div className="container relative mx-auto px-4 md:px-6">
      <div className="grid gap-8 lg:grid-cols-[0.8fr_1.4fr] lg:gap-16">
        <div className="text-center lg:text-left">
          <p className="hl-eyebrow mb-3"><Tx k="home.why.eyebrow" /></p>
          <h2 id="home-why-h" className="hl-serif t-h2 text-home-ink">
            <Tx k="home.why.lead" /> <span className="text-home-rose"><Tx k="home.why.accent" /></span> <Tx k="home.why.tail" />
          </h2>
          <div
            aria-hidden="true"
            className="mx-auto mt-6 h-1.5 w-24 rounded-full bg-gradient-to-r from-home-gerua to-home-gold lg:mx-0"
          />
        </div>

        <div className="space-y-5 border-home-gold font-home-sans t-body text-home-muted lg:border-l-2 lg:pl-10">
          <div id="home-why-body" className="space-y-5">
            {shown.map((p, i) => (
              <p key={i} className={i === 0 ? "t-lead text-home-ink" : undefined}>
                {p}
              </p>
            ))}
          </div>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="home-why-body"
            onClick={() => setOpen((v) => !v)}
            className="hl-btn-ghost hl-btn-sm inline-flex items-center gap-1.5"
          >
            <Tx k={open ? "common.readLess" : "common.readMore"} />
            <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  </section>
  );
};

export default WhyAstrologySection;
