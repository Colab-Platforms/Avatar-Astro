import * as AccordionPrimitive from "@radix-ui/react-accordion";
import Tx from "@/i18n/Tx";
import { Minus, Plus } from "lucide-react";
import { usePublicContent } from "@/lib/publicContent";
import { homeFaqs } from "@/data/homeFaqs";

/** pageTitle: render the heading as the page H1 (standalone /faq page); the homepage keeps an H2. */
const FaqSection = ({ pageTitle = false }: { pageTitle?: boolean }) => {
  const Heading = pageTitle ? "h1" : "h2";
  // FAQs published from the admin panel are listed after the built-in ones.
  const published = usePublicContent("FAQ").map((f) => ({ question: f.title, answer: f.body }));
  const allFaqs = [...homeFaqs, ...published];
  return (
  <section className="hl-section relative z-10 w-full" aria-labelledby="home-faq-h">
    <div className="container relative mx-auto px-4 md:px-6">
      <div className="grid gap-6 lg:grid-cols-[0.8fr_1.3fr] lg:gap-12">
        <div className="text-center lg:text-left">
          <p className="hl-eyebrow mb-3"><Tx k="home.faq.eyebrow" /></p>
          <Heading id="home-faq-h" className="hl-serif t-h2 text-home-ink">
            <Tx k="home.faq.lead" /> <span className="text-home-rose"><Tx k="home.faq.accent" /></span>
          </Heading>
          <p className="mx-auto mt-4 max-w-sm font-home-sans t-body italic text-home-muted lg:mx-0">
            <Tx k="home.faq.body" />
          </p>
        </div>

        <AccordionPrimitive.Root type="single" collapsible defaultValue="faq-0" className="w-full space-y-2">
          {allFaqs.map((faq, i) => (
            <AccordionPrimitive.Item
              key={`${i}-${faq.question}`}
              value={`faq-${i}`}
              className="group rounded-2xl border border-home-line bg-home-ivory transition-[border-color,box-shadow] duration-300 hover:border-home-gerua/40 hover:shadow-[0_6px_18px_-12px_rgba(84,32,46,0.45)] data-[state=open]:border-home-gerua/40"
            >
              <AccordionPrimitive.Header>
                <AccordionPrimitive.Trigger className="flex w-full items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-home-gerua">
                  <span className="font-home-sans t-body font-semibold text-home-ink">
                    {faq.question}
                  </span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-home-line text-home-ink transition-colors duration-300 group-data-[state=open]:border-transparent group-data-[state=open]:bg-home-gerua group-data-[state=open]:text-home-ivory">
                    <Plus className="h-4 w-4 group-data-[state=open]:hidden" aria-hidden="true" />
                    <Minus className="hidden h-4 w-4 group-data-[state=open]:block" aria-hidden="true" />
                  </span>
                </AccordionPrimitive.Trigger>
              </AccordionPrimitive.Header>
              <AccordionPrimitive.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                <p className="px-5 pb-4 pr-14 font-home-sans t-body text-home-muted">
                  {faq.answer}
                </p>
              </AccordionPrimitive.Content>
            </AccordionPrimitive.Item>
          ))}
        </AccordionPrimitive.Root>
      </div>
    </div>
  </section>
  );
};

export default FaqSection;
