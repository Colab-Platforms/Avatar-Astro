import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useSeo } from "@/hooks/useSeo";

/**
 * About MyBhagya. Kept short on purpose. No founder details, dates, figures, testimonials or partnerships are stated,
 * because none are on record.
 */

const SITE = "https://www.mybhagya.in";

const PURPOSE = [
  { t: "Translate", b: "Turn charts and Sanskrit terms into explanations anyone can follow." },
  { t: "Personalise", b: "Base readings on your own birth details, not general sun-sign text." },
  { t: "Give context", b: "Show the reasoning behind each result, so you can think it through." },
];

const PHILOSOPHY = [
  { title: "Knowledge over fear", body: "We explain what a placement means, without alarm." },
  { title: "Understanding over confusion", body: "Every traditional term comes with a plain explanation." },
  { title: "Reflection over guaranteed predictions", body: "Readings describe tendencies, never promised outcomes." },
  { title: "Tradition, made accessible", body: "Vedic principles, presented in clear and simple language." },
  { title: "Your choice, your responsibility", body: "Astrology can inform your thinking; the decisions stay yours." },
];

const COMMITMENTS = [
  { title: "Clear content", body: "Written for beginners, without diluting the tradition." },
  { title: "Responsible guidance", body: "No fear-based language and no promised results." },
  { title: "Privacy", body: "Saved readings stay in your dashboard, and you can delete them." },
];

const Eyebrow = ({ children }: { children: ReactNode }) => (
  <p className="mb-3 font-home-sans text-xs font-bold uppercase tracking-[0.22em] text-[#A0471B]">{children}</p>
);

const Wrap = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8 ${className}`}>{children}</div>
);

const About = () => {
  useSeo({
    title: "About MyBhagya | Vedic Astrology, Clearly Explained",
    description:
      "MyBhagya brings traditional Vedic astrology and modern technology together, explained in simple, clear language.",
    canonical: `${SITE}/about`,
  });

  return (
    <div className="relative z-10 pt-24 font-home-sans text-[#301607] md:pt-28">
      {/* Hero */}
      <header>
        <Wrap className="grid items-center gap-10 pb-14 pt-6 md:pb-20 md:pt-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-16">
          <div>
            <Eyebrow>About MyBhagya</Eyebrow>
            <h1 className="font-home-serif text-[2.1rem] font-semibold leading-[1.15] sm:text-5xl lg:text-[3.2rem]">
              Vedic astrology, explained with clarity and care
            </h1>
            <p className="mt-6 max-w-[36rem] text-lg leading-[1.75] text-[#4A2E1F]">
              MyBhagya is an Indian astrology and spiritual guidance platform. We follow traditional Vedic principles
              and explain the results in simple language, for beginners and experienced readers alike.
            </p>
            <Link to="/birth-chart" className="hl-btn mt-8">
              Create your Kundli <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <figure className="relative mx-auto w-full max-w-[520px] lg:max-w-none">
            <div className="absolute -right-3 -top-3 hidden h-full w-full border border-[#C9925A]/60 sm:block" aria-hidden="true" />
            <img
              src="/images/tools/birth-chart-feature.jpg"
              alt="A hand-drawn birth chart with the twelve houses and planetary positions marked"
              width={800}
              height={600}
              loading="eager"
              decoding="async"
              className="relative aspect-[4/3] w-full object-cover shadow-[0_18px_40px_rgba(89,34,9,0.18)]"
            />
          </figure>
        </Wrap>
      </header>

      {/* Story + Purpose */}
      <section aria-labelledby="story-h" className="border-y border-[#E0C8B0] bg-[#FBF5EC]">
        <Wrap className="py-14 md:py-20">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
            <div>
              <Eyebrow>Our story</Eyebrow>
              <h2 id="story-h" className="font-home-serif text-3xl font-semibold leading-tight sm:text-4xl">
                Why MyBhagya exists
              </h2>
            </div>
            <p className="text-lg leading-[1.8] text-[#4A2E1F]">
              For many Indian families, the Kundli is part of life, yet the chart itself often stays hard to read.
              MyBhagya keeps the substance of Vedic astrology and uses technology to make it clear, so your chart is
              something you can explore and understand yourself.
            </p>
          </div>

          <ol className="mt-12 grid gap-px overflow-hidden border border-[#E0C8B0] bg-[#E0C8B0] md:grid-cols-3" aria-label="Our purpose">
            {PURPOSE.map((p, i) => (
              <li key={p.t} className="bg-[#F5E9D6] p-6 sm:p-7">
                <span className="font-home-serif text-sm font-semibold text-[#A0471B]" aria-hidden="true">
                  0{i + 1}
                </span>
                <h3 className="mt-1 font-home-serif text-xl font-semibold">{p.t}</h3>
                <p className="mt-2 leading-[1.7] text-[#4A2E1F]">{p.b}</p>
              </li>
            ))}
          </ol>
        </Wrap>
      </section>

      {/* Philosophy */}
      <section aria-labelledby="philosophy-h">
        <Wrap className="grid gap-8 py-14 md:py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <div>
            <Eyebrow>Our philosophy</Eyebrow>
            <h2 id="philosophy-h" className="font-home-serif text-3xl font-semibold leading-tight sm:text-4xl">
              What guides every reading
            </h2>
          </div>
          <ol className="divide-y divide-[#E0C8B0] border-y border-[#E0C8B0]">
            {PHILOSOPHY.map((p, i) => (
              <li key={p.title} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-4 py-5">
                <span className="font-home-serif text-2xl font-semibold leading-none text-[#C9925A]" aria-hidden="true">
                  {["I", "II", "III", "IV", "V"][i]}
                </span>
                <div>
                  <h3 className="font-home-serif text-lg font-semibold sm:text-xl">{p.title}</h3>
                  <p className="mt-1 text-[#4A2E1F]">{p.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Wrap>
      </section>

      {/* Commitment */}
      <section aria-labelledby="commitment-h" className="border-t border-[#E0C8B0] bg-[#FBF5EC]">
        <Wrap className="py-14 md:py-20">
          <Eyebrow>Our commitment</Eyebrow>
          <h2 id="commitment-h" className="font-home-serif text-3xl font-semibold leading-tight sm:text-4xl">
            What you can expect from us
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {COMMITMENTS.map((c) => (
              <div key={c.title} className="border-l-2 border-[#C9925A] pl-5">
                <h3 className="text-lg font-bold">{c.title}</h3>
                <p className="mt-1 leading-[1.7] text-[#4A2E1F]">{c.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-10 border-t border-[#E0C8B0] pt-5 text-sm text-[#6B4A37]">
            Readings are for reflection and are not a substitute for medical, legal or financial advice.
          </p>
        </Wrap>
      </section>

      {/* Closing CTA */}
      <section aria-labelledby="cta-h">
        <Wrap className="py-14 md:py-20">
          <div className="relative overflow-hidden bg-[#592209] px-6 py-12 text-center text-[#F5E9D6] sm:px-12 md:py-14">
            <div className="pointer-events-none absolute inset-3 border border-[#E9B887]/30" aria-hidden="true" />
            <div className="relative mx-auto max-w-[36rem]">
              <h2 id="cta-h" className="font-home-serif text-3xl font-semibold leading-tight text-[#FBF5EC] sm:text-4xl">
                Begin with your own chart
              </h2>
              <p className="mt-3 text-lg text-[#EADBC6]">Create your Janma Kundali and explore what it shows.</p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Link
                  to="/birth-chart"
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#FBF5EC] px-6 font-bold text-[#592209] transition-colors hover:bg-[#F0DFC7]"
                >
                  Create your Kundli <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex min-h-[46px] items-center rounded-full border border-[#E9B887]/70 px-6 font-bold text-[#FBF5EC] transition-colors hover:bg-white/10"
                >
                  Contact us
                </Link>
              </div>
            </div>
          </div>
        </Wrap>
      </section>
    </div>
  );
};

export default About;
