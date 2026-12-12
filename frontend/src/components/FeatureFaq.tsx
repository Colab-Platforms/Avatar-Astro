import AccordionItem from "@/components/AccordionItem";
import { FEATURE_FAQS, type FaqKey } from "@/data/featureFaqs";

/** Standalone FAQ block for a feature page, styled like the education sections. Content lives in data/featureFaqs.ts. */
const FeatureFaq = ({ feature, className = "" }: { feature: FaqKey; className?: string }) => {
  const faqs = FEATURE_FAQS[feature];
  return (
    <section
      aria-labelledby={`${feature}-faq-title`}
      data-testid="feature-faq"
      className={`relative mx-auto w-full max-w-3xl px-4 pb-10 pt-6 text-left text-[#301607] ${className}`}
    >
      <article className="rounded-2xl border border-[#592209]/15 bg-[#FBF5EC] px-4 pb-1 pt-3.5 sm:px-5">
        <h2 id={`${feature}-faq-title`} className="mb-1 text-[16px] leading-snug text-[#592209] sm:text-[18px]" style={{ fontFamily: "'Cinzel', Georgia, serif" }}>
          Frequently Asked Questions
        </h2>
        <div>
          {faqs.map((f) => (
            <AccordionItem key={f.question} title={f.question}>
              <p className="text-[15px] leading-[1.6] text-[#4A2E1F] sm:text-[15.5px]">{f.answer}</p>
            </AccordionItem>
          ))}
        </div>
      </article>
    </section>
  );
};

export default FeatureFaq;
