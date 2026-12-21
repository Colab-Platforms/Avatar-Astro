import type { ReactNode } from "react";
import { ArrowRight, Car, Scale, Sparkles, UserRound } from "lucide-react";
import AccordionItem from "@/components/AccordionItem";
import { PLANET_BY_DIGIT, themeFor } from "@/lib/numerology";
import { relationBetween } from "./vehicleNumerology";
import VehicleHeroArt from "./VehicleHeroArt";
import "./vehicle.css";

const serif = { fontFamily: "Cinzel, Georgia, serif" } as const;
const WRAP = "mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-10";

const Star = () => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-[#B96F58]" fill="currentColor" aria-hidden="true"><path d="M12 1l2.4 8.6L23 12l-8.6 2.4L12 23l-2.4-8.6L1 12l8.6-2.4z" /></svg>
);

export const SectionHead = ({ id, title, children, align = "center" }: { id: string; title: string; children?: ReactNode; align?: "center" | "left" }) => (
  <div className={align === "center" ? "mx-auto mb-5 max-w-3xl text-center lg:mb-6" : "mb-5 max-w-3xl lg:mb-6"}>
    <h2 id={id} className="text-[clamp(1.5rem,1.1rem+1.6vw,2.2rem)] font-semibold leading-[1.2] tracking-[0.01em] text-[#54202E] [text-wrap:balance]" style={serif}>{title}</h2>
    <div aria-hidden="true" className={`mt-3 flex items-center gap-3 ${align === "center" ? "mx-auto max-w-[16rem]" : "max-w-[16rem]"}`}>
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#D9A38F]" />
      <Star />
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#D9A38F]" />
    </div>
    {children && <div className="mt-4 text-base leading-relaxed text-[#805B58] sm:text-[1.0625rem]">{children}</div>}
  </div>
);

/** Opens the calculator dialog. */
const CtaLink = ({ children, onOpen, className = "" }: { children: ReactNode; onOpen: () => void; className?: string }) => (
  <button
    type="button"
    aria-haspopup="dialog"
    onClick={onOpen}
    className={`group inline-flex items-center justify-center gap-2 rounded-full bg-[#54202E] px-7 py-3 text-[15px] font-semibold tracking-wide text-[#FFF4EC] shadow-[0_8px_22px_rgba(84,32,46,0.3)] transition hover:bg-[#722E40] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] focus-visible:ring-offset-2 ${className}`}
  >
    {children}
    <ArrowRight size={16} aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" />
  </button>
);

/** Section 1 */
export function VehicleHero({ imageAlt, onOpen, plate, example }: { imageAlt: string; onOpen: () => void; plate?: string; example?: boolean }) {
  return (
    <section aria-labelledby="veh-hero-h" className="relative">
      <div className={`${WRAP} grid items-center gap-8 page-top pb-4 lg:grid-cols-[55fr_45fr] lg:gap-10 lg:pb-6`}>
        <div className="veh-fade min-w-0">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#F5DCD0] px-4 py-1.5 text-[0.78rem] font-semibold uppercase tracking-[0.14em] text-[#54202E]">
            <Car size={15} aria-hidden="true" /> Vehicle Number Jyotish
          </p>
          <h1 id="veh-hero-h" className="text-[clamp(1.9rem,1.1rem+3vw,3.4rem)] font-semibold leading-[1.1] tracking-[0.01em] text-[#54202E] [text-wrap:balance]" style={serif}>
            Your Vehicle. Your Lucky Number.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-[#722E40] sm:text-lg">
            In Indian numerology every number belongs to a planet. Your Birth Number and Life Path come from your date of birth, and a vehicle&rsquo;s registration number reduces to a single digit too. Read side by side, the two show how comfortably a number sits with you.
          </p>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#805B58]">Traditional numerology, shown step by step. A guide for reflection, not a guarantee.</p>
          <div className="mt-7"><CtaLink onOpen={onOpen}>Find My Lucky Number</CtaLink></div>
        </div>
        <div className="mx-auto w-full max-w-[22rem] sm:max-w-[28rem] lg:max-w-none">
          <VehicleHeroArt label={imageAlt} plate={plate} example={example} className="mx-auto lg:max-w-[34rem]" />
        </div>
      </div>
    </section>
  );
}

/** Section 2 */
const WHY = [
  { icon: UserRound, title: "Personal Connection", text: "Your Birth Number and Life Path are worked out from your date of birth. They describe you, and they are the reference every vehicle number is read against." },
  { icon: Sparkles, title: "Number Energy", text: "Each digit from 1 to 9 has a ruling planet and a traditional theme. A registration number is added up and reduced to one digit to find which theme it carries." },
  { icon: Scale, title: "Vehicle Compatibility", text: "The planet of the vehicle's number is compared with the planets of your two numbers, using natural planetary friendship. The result is a label such as Strong match or Neutral match, never a prediction." },
];
export function WhyMatters() {
  return (
    <section aria-labelledby="veh-why-h" className="py-[var(--space-section-half)]">
      <div className={WRAP}>
        <div data-rv>
          <SectionHead id="veh-why-h" title="Why Your Vehicle Number Matters">
            Many people choose a registration number by habit or by fancy. Traditional numerology offers a calmer approach: work out the number behind the digits, then see how it relates to yours.
          </SectionHead>
        </div>
        <ul className="grid gap-8 md:grid-cols-3 md:gap-0 md:divide-x md:divide-[#D9A38F]/50">
          {WHY.map(({ icon: Icon, title, text }) => (
            <li key={title} data-rv className="md:px-8 lg:px-10 first:md:pl-0 last:md:pr-0">
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-[#D9A38F] bg-[#FFF4EC] text-[#54202E]"><Icon size={20} aria-hidden="true" /></span>
              <h3 className="text-lg font-semibold text-[#54202E]" style={serif}>{title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#805B58]">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Section 4 */
export function NumberMeanings() {
  return (
    <section aria-labelledby="veh-nums-h" className="bg-gradient-to-b from-transparent via-[#F5DCD0]/45 to-transparent py-[var(--space-section-half)]">
      <div className={WRAP}>
        <div data-rv>
          <SectionHead id="veh-nums-h" title="Understanding the Meaning of Numbers">
            The planets and themes below are the traditional Indian numerology table used by this calculator. They are interpretations to reflect on, not calculations or promises.
          </SectionHead>
        </div>
        <ol className="grid gap-3 sm:grid-cols-3 sm:gap-4 lg:gap-5">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
            const { planet, symbol } = PLANET_BY_DIGIT[n];
            const th = themeFor(n);
            return (
              <li key={n} data-rv className="veh-num group relative rounded-2xl border border-[#EBCBBE] bg-[#FFF8F3]/70 p-4 sm:p-5">
                <div className="flex items-baseline gap-3">
                  <span className="veh-num-n text-4xl font-semibold leading-none text-[#54202E]" style={serif}>{n}</span>
                  <span className="text-sm font-semibold text-[#8E4F43]"><span aria-hidden="true">{symbol}</span> {planet}</span>
                </div>
                <p className="mt-2 text-[13px] font-semibold text-[#54202E]">{th.keywords}</p>
                <p className="mt-1 text-[13.5px] leading-snug text-[#805B58]">{th.text}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/** Section 5: derived only from the existing planetary-friendship rule, nothing new. */
const GROUPS = [
  { key: "friend", label: "Friendly", sub: "same number or natural friend", dot: "bg-[#54202E] text-[#FFF4EC]" },
  { key: "neutral", label: "Neutral", sub: "neither close nor far", dot: "bg-[#F5DCD0] text-[#54202E] ring-1 ring-[#D9A38F]" },
  { key: "enemy", label: "Less aligned", sub: "not a natural friend", dot: "bg-[#FFF8F3] text-[#8E4F43] ring-1 ring-[#8E4F43]/40" },
] as const;

const relationsFor = (n: number) => {
  const out: Record<string, number[]> = { friend: [], neutral: [], enemy: [] };
  for (let d = 1; d <= 9; d++) {
    const { relation } = relationBetween(n, d);
    out[relation === "same" ? "friend" : relation].push(d);
  }
  return out;
};

const Chip = ({ n, cls }: { n: number; cls: string }) => (
  <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-semibold ${cls}`}>{n}</span>
);

export function Compatibility() {
  return (
    <section aria-labelledby="veh-compat-h" className="py-[var(--space-section-half)]">
      <div className={WRAP}>
        <div data-rv>
          <SectionHead id="veh-compat-h" title="Find the Connection Between Your Birth Number and Vehicle Number">
            Your Birth Number comes from the day you were born and your Life Path from your full date of birth. A vehicle number is read against both: the planet of its single digit is compared with the planet of each of yours.
          </SectionHead>
        </div>

        <ol className="mx-auto mb-8 grid max-w-4xl gap-4 text-center sm:grid-cols-3">
          {[
            ["1", "Find your numbers", "Add the digits of your birth day for your Birth Number, and of your whole date for your Life Path."],
            ["2", "Reduce the vehicle number", "Add the digits of the registration number until one digit is left."],
            ["3", "Compare the planets", "Each digit has a planet. Same or a natural friend scores well; not a natural friend scores lower."],
          ].map(([n, h, p]) => (
            <li key={n} data-rv className="px-2">
              <span className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#54202E] text-sm font-semibold text-[#FFF4EC]">{n}</span>
              <p className="font-semibold text-[#54202E]">{h}</p>
              <p className="mt-1 text-sm leading-snug text-[#805B58]">{p}</p>
            </li>
          ))}
        </ol>

        <div data-rv className="mx-auto max-w-5xl rounded-2xl border border-[#EBCBBE] bg-[#FFF8F3]/70 p-4 sm:p-6">
          <p className="mb-1 text-center text-sm font-semibold uppercase tracking-[0.14em] text-[#8E4F43]">Which vehicle numbers sit comfortably with your number</p>
          <ul className="mb-4 flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-xs text-[#805B58]" aria-label="Key">
            {GROUPS.map((g) => (
              <li key={g.key} className="inline-flex items-center gap-2"><span aria-hidden="true" className={`inline-block h-4 w-4 rounded-full ${g.dot}`} /> <span><strong className="text-[#54202E]">{g.label}</strong>, {g.sub}</span></li>
            ))}
          </ul>

          <div role="table" aria-label="Friendly, neutral and less aligned vehicle numbers for each Birth Number or Life Path" className="text-sm">
            <div role="row" className="hidden grid-cols-[8.5rem_repeat(3,minmax(0,1fr))] gap-3 border-b border-[#EBCBBE] pb-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#8E4F43] md:grid">
              <span role="columnheader">Your number</span>
              {GROUPS.map((g) => <span role="columnheader" key={g.key}>{g.label}</span>)}
            </div>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => {
              const rel = relationsFor(n);
              return (
                <div role="row" key={n} className="grid grid-cols-[3.25rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1.5 border-b border-[#EBCBBE]/60 py-3 last:border-b-0 md:grid-cols-[8.5rem_repeat(3,minmax(0,1fr))]">
                  <div role="rowheader" className="row-span-3 flex items-center gap-2 md:row-span-1">
                    <span className="text-2xl font-semibold leading-none text-[#54202E]" style={serif}>{n}</span>
                    <span className="hidden text-xs font-semibold text-[#8E4F43] sm:inline md:inline"><span aria-hidden="true">{PLANET_BY_DIGIT[n].symbol}</span> {PLANET_BY_DIGIT[n].planet}</span>
                  </div>
                  {GROUPS.map((g) => (
                    <div role="cell" key={g.key} className="flex flex-wrap items-center gap-1.5">
                      <span className="w-[5.5rem] shrink-0 text-[11px] font-semibold uppercase tracking-wide text-[#8E4F43] md:hidden">{g.label}</span>
                      {rel[g.key].length ? rel[g.key].map((d) => <Chip key={d} n={d} cls={g.dot} />) : <span className="text-xs text-[#805B58]">None</span>}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-center text-xs leading-relaxed text-[#805B58]">
            Based on the natural planetary friendships in Brihat Parashara Hora Shastra. Rahu (4) and Ketu (7) are not in that text, so by a common convention they are read like Saturn and Mars. Schools differ. The calculator applies exactly this rule.
          </p>
        </div>
      </div>
    </section>
  );
}

/** Section 6 */
const FAQS: [string, string][] = [
  ["How can I find my lucky vehicle number?", "Enter your date, time and place of birth in the calculator, choose your vehicle type and “Find a new lucky number”. MyBhagya works out your Birth Number and Life Path, then suggests everyday four-digit numbers whose digits add up to a number traditionally read as friendly to yours."],
  ["Does my date of birth affect my vehicle number?", "In this method, yes. Your Birth Number comes from your day of birth and your Life Path from your full date of birth, and every vehicle number is compared with both. Your time and place of birth give the Panchang details shown with your profile, which describe you but are not part of the number calculation."],
  ["Which number is considered favourable for a vehicle?", "There is no single lucky number for everyone. A number is read as comfortable when its planet is the same as, or a natural friend of, the planets of your Birth Number and Life Path. The same number can be a Strong match for one person and Less aligned for another."],
  ["Can I check an existing vehicle registration number?", "Yes. Choose “Check my existing vehicle number” and enter it. You will see the digits evaluated, their sum, the single-digit number, its planet and how it compares with yours, with the working shown. You can also compare up to three numbers side by side."],
  ["Can I find a lucky number for a new car or bike?", "Yes. Choose the vehicle type, then “Find a new lucky number”. You can add a preferred number or a range. Suggestions are everyday numbers rather than premium or fancy patterns, and actual availability and allotment depend on your RTO."],
  ["Does vehicle type affect vehicle numerology?", "No. The traditional method is the same for every type of vehicle. The type you choose is shown with your result for reference."],
];
export function VehicleFaq() {
  return (
    <section aria-labelledby="veh-faq-h" className="bg-gradient-to-b from-transparent via-[#F5DCD0]/45 to-transparent py-[var(--space-section-half)]">
      <div className={WRAP}>
        <div data-rv><SectionHead id="veh-faq-h" title="Frequently Asked Questions" /></div>
        <div data-rv className="mx-auto max-w-3xl rounded-2xl border border-[#EBCBBE] bg-[#FFF8F3]/80 px-4 py-1 sm:px-6">
          {FAQS.map(([q, a]) => (
            <AccordionItem key={q} title={q}>
              <p className="text-[15px] leading-[1.65] text-[#805B58]">{a}</p>
            </AccordionItem>
          ))}
        </div>
        <p className="mx-auto mt-5 max-w-2xl text-center text-xs leading-relaxed text-[#805B58]">Numerology is a traditional belief system and is not scientifically proven. A number does not promise good or bad fortune.</p>
      </div>
    </section>
  );
}

/** Section 7 */
export function FinalCta({ onOpen }: { onOpen: () => void }) {
  return (
    <section aria-labelledby="veh-cta-h" className="py-6 text-center lg:py-9">
      <div className={WRAP} data-rv>
        <h2 id="veh-cta-h" className="mx-auto max-w-3xl text-[clamp(1.6rem,1.1rem+2vw,2.5rem)] font-semibold leading-[1.2] tracking-[0.01em] text-[#54202E] [text-wrap:balance]" style={serif}>
          Ready to Find Your Lucky Vehicle Number?
        </h2>
        <div aria-hidden="true" className="mx-auto mt-3 flex max-w-[12rem] items-center gap-3">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#D9A38F]" /><Star /><span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#D9A38F]" />
        </div>
        <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#805B58]">Enter your birth details once and see every number explained step by step.</p>
        <div className="mt-7"><CtaLink onOpen={onOpen}>Calculate My Lucky Number</CtaLink></div>
      </div>
    </section>
  );
}
