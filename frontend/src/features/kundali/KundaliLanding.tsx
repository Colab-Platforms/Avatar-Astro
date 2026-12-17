
const serif = { fontFamily: "Cinzel, Georgia, serif" } as const;


/** Eyebrow, main heading and one short description for the Janma Kundali page. */
export function KundaliIntro() {
  return (
    <div>
      <p className="mb-3 inline-flex items-center rounded-full bg-[#F5DCD0] px-3.5 py-1 text-[0.74rem] font-semibold uppercase tracking-[0.14em] text-[#54202E]">
        Janma Kundali · Vedic Astrology
      </p>
      <h1 className="text-[clamp(1.75rem,1.2rem+1.9vw,2.75rem)] font-semibold leading-[1.1] tracking-[0.01em] text-[#54202E] [text-wrap:balance]" style={serif}>
        Discover Your Cosmic Blueprint
      </h1>
      <p className="mt-3 max-w-lg text-base leading-relaxed text-[#722E40]">
        Your Janma Kundali maps the sky at the moment and place you were born: your Janma Rashi, your Nakshatra and the positions of the planets.
      </p>
    </div>
  );
}
