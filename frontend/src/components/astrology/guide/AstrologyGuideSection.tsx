import { useRef, type ReactNode } from "react";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import AboutAudioPlayer from "@/components/astrology/AboutAudioPlayer";
import { renderBlockBody, type EducationBlock, type EducationFaq } from "@/components/EducationSection";
import FlatAccordion, { AccordionRow } from "./FlatAccordion";
import InsightCards, { type InsightCard } from "./InsightCards";
import GuideDisclaimer from "./GuideDisclaimer";

interface Props {
  /** Prefix for generated ids; unique per page. */
  idPrefix: string;
  eyebrow: string;
  heading: string;
  intro: string;
  cards: InsightCard[];
  cardsLabel: string;
  /** Tool slug (a featureCatalog id); shows the audio guide when set. */
  audioToolSlug?: string;
  blocks: EducationBlock[];
  faqs?: EducationFaq[];
  faqHeading: string;
  /** Resolves a FAQ's text (dictionary key or plain). */
  faqText: (f: EducationFaq) => { question: string; answer: string };
  disclaimer: string;
  /** Optional extra content between the intro and the cards (rarely needed). */
  children?: ReactNode;
}

/**
 * Reusable "learn about this tool" section for astrology tools: centred header, short insight cards, the audio guide,
 * one accordion of numbered explanations, a separate two-column FAQ and a closing disclaimer.
 */
export default function AstrologyGuideSection(p: Props) {
  const ref = useRef<HTMLElement>(null);
  useScrollReveal(ref, "[data-guide-reveal]", []);
  const titleId = `${p.idPrefix}-guide-title`;
  const faqs = p.faqs ?? [];
  const num = (i: number) => String(i + 1).padStart(2, "0");

  return (
    <section
      ref={ref}
      aria-labelledby={titleId}
      data-testid="education-section"
      className="mx-auto w-full max-w-[1200px] px-4 py-6 text-left text-[#45232A] sm:px-6 sm:py-8 lg:px-8 lg:py-10"
    >
      <header data-guide-reveal className="mx-auto max-w-[720px] text-center">
        <p className="text-[12.5px] font-semibold uppercase tracking-[0.26em] text-[#8E6A22]">{p.eyebrow}</p>
        <h2 id={titleId} className="t-h2 mt-3 text-[#54202E]">{p.heading}</h2>
        <p className="mx-auto mt-4 max-w-[60ch] text-[16px] leading-relaxed text-[#805B58]">{p.intro}</p>
      </header>

      <div data-guide-reveal className="mt-10">
        <InsightCards cards={p.cards} label={p.cardsLabel} />
      </div>

      {p.audioToolSlug && (
        <div data-guide-reveal className="mx-auto mt-10 max-w-[880px]">
          <AboutAudioPlayer toolSlug={p.audioToolSlug} variant="guide" />
        </div>
      )}

      <div data-guide-reveal className="mx-auto mt-8 max-w-[880px]">
        <FlatAccordion
          items={p.blocks.map((b, i) => ({
            id: b.heading,
            title: (
              <>
                <span aria-hidden="true" className="mr-3 font-normal text-[#B96F58]">{num(i)}</span>
                {b.heading}
              </>
            ),
            content: renderBlockBody(b),
          }))}
        />
      </div>

      {faqs.length > 0 && (
        <div data-guide-reveal className="mt-14 lg:mt-16">
          <h2 className="t-h2 text-center text-[#54202E]">{p.faqHeading}</h2>
          <div className="mt-8 grid items-start gap-x-8 lg:grid-cols-2">
            {[faqs.slice(0, Math.ceil(faqs.length / 2)), faqs.slice(Math.ceil(faqs.length / 2))].map((col, c) => (
              <div key={c} className="divide-y divide-[#EBCBBE] border-b border-[#EBCBBE] max-lg:first:border-t lg:border-t">
                {col.map((f) => {
                  const { question, answer } = p.faqText(f);
                  return (
                    <AccordionRow key={f.question} title={question}>
                      <p className="text-[15px] leading-[1.65] text-[#805B58]">{answer}</p>
                    </AccordionRow>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      <div data-guide-reveal className="mt-12">
        <GuideDisclaimer>{p.disclaimer}</GuideDisclaimer>
      </div>
    </section>
  );
}
