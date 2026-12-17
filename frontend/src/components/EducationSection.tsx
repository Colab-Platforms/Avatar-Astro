import { useRef, type ReactNode } from "react";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { useTranslation } from "react-i18next";
import AboutAudioPlayer from "@/components/astrology/AboutAudioPlayer";
import AccordionItem from "@/components/AccordionItem";

export interface EducationBlock {
  heading: string;
  /** Plain paragraphs, shown in order. */
  paragraphs?: string[];
  /** Bulleted (or numbered, when `ordered`) list shown after the paragraphs. */
  list?: ReactNode[];
  ordered?: boolean;
  /** Optional small table (e.g. a letter-to-number mapping). */
  table?: { head: string[]; rows: string[][]; caption?: string };
  /** Paragraphs shown after the list/table. */
  after?: string[];
}

export interface EducationFaq {
  /** Optional dictionary key prefix (e.g. "gunaText.faq.zodiac.0"); the text is looked up as <id>.question / <id>.answer. */
  id?: string;
  question: string;
  answer: string;
}

interface EducationSectionProps {
  /** Used for the section's accessible name and as the eyebrow label, e.g. "About Tarot Experience". */
  title: string;
  blocks: EducationBlock[];
  faqs?: EducationFaq[];
  disclaimer: string;
  /** Prefix for generated element ids; must be unique per page. */
  idPrefix: string;
  /** Tool slug (a featureCatalog id). When set, a "Listen to this section" audio player is shown. */
  audioToolSlug?: string;
  /** Fill the parent container (two columns of sections on large screens) instead of the narrow 768px column. Off by default. */
  wide?: boolean;
  /**
   * Editorial layout (opt-in): a wide two-column section with a header, a visual card and the audio card on the
   * left and the accordions on the right; stacked on small screens as header, audio, accordions, visual.
   */
  editorial?: { heading: string; intro: string; visual?: ReactNode };
  /** Layout mode: centered (default, narrow single-column) or split (full-width 2-column band). */
  layout?: "centered" | "split";
}

/** The content of one explanation block (paragraphs, list, table, closing paragraphs). */
export function renderBlockBody(b: EducationBlock) {
  return (
    <div className="space-y-2.5 text-[15px] leading-[1.6] text-[#805B58] sm:text-[15.5px]">
      {b.paragraphs?.map((p) => (
        <p key={p}>{p}</p>
      ))}
      {b.list &&
        (b.ordered ? (
          <ol className="list-decimal space-y-1.5 pl-6 marker:text-[#54202e]">
            {b.list.map((li, j) => (
              <li key={j}>{li}</li>
            ))}
          </ol>
        ) : (
          <ul className="list-disc space-y-1.5 pl-6 marker:text-[#54202e]">
            {b.list.map((li, j) => (
              <li key={j}>{li}</li>
            ))}
          </ul>
        ))}
      {b.table && (
        <div className="overflow-x-auto rounded-xl border border-[#54202e]/10">
          <table className="w-full min-w-[320px] border-collapse text-center text-sm">
            {b.table.caption && <caption className="p-2 text-xs text-[#805B58]">{b.table.caption}</caption>}
            <thead>
              <tr className="bg-[#54202e]/10 text-[#54202e]">
                {b.table.head.map((h) => (
                  <th key={h} scope="col" className="border-b border-[#54202e]/10 px-3 py-2 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.table.rows.map((r, ri) => (
                <tr key={ri} className="odd:bg-white/[0.02]">
                  {r.map((c, ci) => (
                    <td key={ci} className="border-b border-[#54202e]/10 px-3 py-2 text-[#805B58]">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {b.after?.map((p) => (
        <p key={p}>{p}</p>
      ))}
    </div>
  );
}

/**
 * Shared "learn more" block rendered BELOW a tool. The tool stays the primary
 * experience; this explains what it is, how results are produced and how to
 * read them. Content is supplied by each tool so it can describe that tool's
 * real method.
 */
export default function EducationSection({ title, blocks, faqs, disclaimer, idPrefix, audioToolSlug, wide = false, editorial, layout = "centered" }: EducationSectionProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLElement>(null);
  // Editorial layout only: header, cards and accordions fade up once as they scroll into view.
  useScrollReveal(ref, editorial ? "[data-edu-reveal]" : "[data-edu-none]", [!!editorial]);

  if (editorial) {
    const faqTitle = t("gunaText.faq.heading");
    return (
      <section
        ref={ref}
        aria-labelledby={`${idPrefix}-edu-title`}
        data-testid="education-section"
        className="relative isolate mx-auto w-full max-w-[1280px] overflow-hidden rounded-[2rem] px-1 py-6 text-left text-[#45232a] sm:px-6 sm:py-8 lg:px-10 lg:py-10"
      >
        {/* Decoration, behind the content: soft gold light, fine orbits and a small constellation. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_12%_18%,rgba(229,196,119,0.18),transparent_55%),radial-gradient(ellipse_at_88%_82%,rgba(185,111,88,0.14),transparent_55%)]" />
          <svg viewBox="0 0 400 400" className="absolute -right-24 -top-24 h-[360px] w-[360px] opacity-60" fill="none">
            <circle cx="200" cy="200" r="190" stroke="#B96F58" strokeOpacity="0.35" strokeWidth="0.8" />
            <circle cx="200" cy="200" r="150" stroke="#B96F58" strokeOpacity="0.28" strokeWidth="0.8" strokeDasharray="1.5 7" />
            <circle cx="200" cy="200" r="110" stroke="#B96F58" strokeOpacity="0.22" strokeWidth="0.8" />
          </svg>
          <svg viewBox="0 0 140 80" className="absolute bottom-10 left-6 h-[60px] w-[110px] opacity-70" fill="none">
            <polyline points="6,60 38,38 70,48 104,18 132,30" stroke="#B96F58" strokeOpacity="0.55" strokeWidth="0.8" />
            {[[6, 60], [38, 38], [70, 48], [104, 18], [132, 30]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2" fill="#D9A38F" />)}
          </svg>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-12 lg:gap-y-6">
          <header data-edu-reveal className="lg:col-start-1 lg:row-start-1">
            <p id={`${idPrefix}-edu-title`} className="text-[12px] font-semibold uppercase tracking-[0.3em] text-[#8E4F43]">
              {title}
            </p>
            <h2 className="t-h2 mt-2 text-[#54202E]">{editorial.heading}</h2>
            <span aria-hidden="true" className="mt-3 block h-px w-24 bg-gradient-to-r from-[#B96F58] via-[#D9A38F] to-transparent" />
            <p className="t-body mt-4 text-[#805B58]">{editorial.intro}</p>
          </header>

          {audioToolSlug && (
            <div data-edu-reveal className="lg:col-start-1 lg:row-start-3 lg:self-start">
              <AboutAudioPlayer toolSlug={audioToolSlug} variant="card" />
            </div>
          )}

          <div className="space-y-3 lg:col-start-2 lg:row-span-3 lg:row-start-1">
            {blocks.map((b, i) => (
              <div key={b.heading} data-edu-reveal>
                <AccordionItem
                  premium
                  variant="section"
                  as="h3"
                  title={
                    <>
                      <span aria-hidden="true" className="mr-2.5 font-normal text-[#B96F58]">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      {b.heading}
                    </>
                  }
                >
                  {renderBlockBody(b)}
                </AccordionItem>
              </div>
            ))}
            {!!faqs?.length && (
              <article data-edu-reveal className="rounded-2xl border border-[#B96F58]/35 bg-gradient-to-b from-[#FFF8F3] to-[#FCEAE1] px-4 pb-1 pt-4 shadow-[0_6px_18px_-14px_rgba(84,35,15,0.3)] sm:px-5">
                <h3 className="mb-1 flex items-center gap-2.5 text-[16.5px] leading-snug text-[#54202E] sm:text-[18px]" style={{ fontFamily: "'Cinzel', Georgia, serif" }}>
                  <span aria-hidden="true" className="text-[#B96F58]">{String(blocks.length + 1).padStart(2, "0")}</span>
                  {faqTitle}
                </h3>
                <div>
                  {faqs.map((f) => (
                    <AccordionItem premium key={f.question} title={f.id ? t(`${f.id}.question`, { defaultValue: f.question }) : f.question}>
                      <p className="text-[15px] leading-[1.65] text-[#805B58] sm:text-[15.5px]">{f.id ? t(`${f.id}.answer`, { defaultValue: f.answer }) : f.answer}</p>
                    </AccordionItem>
                  ))}
                </div>
              </article>
            )}
          </div>

          {editorial.visual && (
            <div data-edu-reveal className="lg:col-start-1 lg:row-start-2">
              {editorial.visual}
            </div>
          )}
        </div>

        <p className="mx-auto mt-8 max-w-3xl px-2 text-center text-[13.5px] italic leading-relaxed text-[#805B58]">{disclaimer}</p>
      </section>
    );
  }
  const accordions = (
  <div className={wide ? "grid items-start gap-2.5 lg:grid-cols-2" : "space-y-2.5"}>
    {blocks.map((b, i) => (
      <AccordionItem
        key={b.heading}
        variant="section"
        as="h2"
        title={
          <>
            <span aria-hidden="true" className="mr-2 text-[#54202e]/70">
              {i + 1}.
            </span>
            {b.heading}
          </>
        }
      >
        {renderBlockBody(b)}
      </AccordionItem>
    ))}

    {!!faqs?.length && (
      <article className={`rounded-2xl border border-[#54202e]/15 bg-[#FFF8F3]/60 px-4 pb-1 pt-3.5 sm:px-5 ${wide ? "lg:col-span-2" : ""}`}>
        <h2
          className="mb-1 text-[16px] leading-snug text-[#54202e] sm:text-[18px]"
          style={{ fontFamily: "'Cinzel', Georgia, serif" }}
        >
          <span aria-hidden="true" className="mr-2 text-[#54202e]/70">
            {blocks.length + 1}.
          </span>
          {t("gunaText.faq.heading")}
        </h2>
        <div>
          {faqs.map((f) => (
            <AccordionItem key={f.question} title={f.id ? t(`${f.id}.question`, { defaultValue: f.question }) : f.question}>
              <p className="text-[15px] leading-[1.6] text-[#805B58] sm:text-[15.5px]">{f.id ? t(`${f.id}.answer`, { defaultValue: f.answer }) : f.answer}</p>
            </AccordionItem>
          ))}
        </div>
      </article>
    )}
  </div>
  );
  const isSplit = layout === "split";

  if (isSplit) {
    return (
      <section
        aria-labelledby={`${idPrefix}-edu-title`}
        data-testid="education-section"
        className="mx-auto w-full max-w-[1536px] px-4 py-6 text-left text-[#45232a] sm:px-6 lg:px-10 lg:py-10 xl:px-12"
      >
        <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="space-y-4 lg:col-span-5">
            <p
              id={`${idPrefix}-edu-title`}
              className="text-xs font-semibold uppercase tracking-[0.26em] text-[#54202e]"
              style={{ fontFamily: "'Cinzel', Georgia, serif" }}
            >
              {title}
            </p>
            <div className="h-1 w-20 rounded-full bg-gradient-to-r from-[#54202e] to-[#B96F58]" aria-hidden="true" />
            <p className="max-w-[46ch] text-sm italic leading-relaxed text-[#805B58]">{disclaimer}</p>
            {audioToolSlug && <AboutAudioPlayer toolSlug={audioToolSlug} />}
          </div>
          <div className="lg:col-span-7">{accordions}</div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby={`${idPrefix}-edu-title`}
      data-testid="education-section"
      className={`relative mx-auto w-full pb-6 pt-6 md:pb-8 md:pt-8 text-left text-[#45232a] ${wide ? "max-w-none px-0" : "max-w-3xl px-4"}`}
    >
      <div className="mb-6 text-center">
        <p
          id={`${idPrefix}-edu-title`}
          className="text-xs font-semibold uppercase tracking-[0.3em] text-[#54202e]"
          style={{ fontFamily: "'Cinzel', Georgia, serif" }}
        >
          {title}
        </p>
        <div className="mx-auto mt-4 h-px w-24 bg-gradient-to-r from-transparent via-[#54202e] to-transparent" />
      </div>

      {audioToolSlug && <AboutAudioPlayer toolSlug={audioToolSlug} />}

      {accordions}

      <p className="mx-auto mt-5 max-w-3xl px-2 text-center text-sm italic leading-relaxed text-[#805B58]">{disclaimer}</p>
    </section>
  );
}
