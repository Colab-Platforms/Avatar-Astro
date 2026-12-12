import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Check, ChevronDown, TriangleAlert } from "lucide-react";

// One layout for every astrology result, so people learn it once:
//   1. In short (a plain summary)      2. What this means for you      3. Positive indications | Possible challenges
//   4. Practical guidance              5. Advanced astrology details (collapsed by default)
// Simple wording is the default; the technical terms and placements live in the collapsed section. Only sections that have content are
// drawn, so a feature that has no "challenges" does not show an empty box. Same brown/cream look as the rest of the result pages.

export interface AdvancedItem {
  /** The astrology term or placement, e.g. "Lagna lord in the 10th house". */
  term: string;
  /** What it means in one simple sentence. */
  plain?: string;
  /** The calculated fact and/or the traditional reading, for people who know astrology. */
  detail?: string;
}

export interface StructuredReading {
  summary?: string;
  meaning?: string;
  positives?: string[];
  challenges?: string[];
  guidance?: string[];
  advanced?: AdvancedItem[];
}

const clean = (a?: string[]) => (a ?? []).map((x) => x?.trim()).filter((x): x is string => !!x);

/** True when there is something to show (used to decide whether to draw the reading at all). */
export const hasReading = (r: StructuredReading | null | undefined): r is StructuredReading =>
  !!r && !!(r.summary?.trim() || r.meaning?.trim() || clean(r.positives).length || clean(r.challenges).length || clean(r.guidance).length || r.advanced?.length);

/** The collapsed "Advanced astrology details" section: closed by default, so simple wording stays the default. */
export const AdvancedDetails = ({ items, testId = "advanced-details", hint, children }: { items?: AdvancedItem[]; testId?: string; hint?: string; children?: ReactNode }) => {
  const { t } = useTranslation();
  const advId = useId();
  const list = (items ?? []).filter((a) => a?.term?.trim());
  if (!list.length && !children) return null;
  return (
    <details className="group rounded-xl border border-[#54202e]/20 bg-white/50 text-left" data-testid={testId}>
      <summary
        aria-controls={advId}
        className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl p-3.5 text-[15px] font-semibold text-[#54202e] marker:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] [&::-webkit-details-marker]:hidden"
      >
        <span>{t("reading.advanced")}</span>
        <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div id={advId} className="space-y-2.5 border-t border-[#54202e]/15 p-3.5 pt-3 text-[15.5px] leading-relaxed text-[#45232a]">
        <p className="m-0 text-sm text-[#805B58]">{hint ?? t("reading.advancedHint")}</p>
        {list.length > 0 && (
          <ul className="m-0 list-none space-y-2 p-0">
            {list.map((a, i) => (
              <li key={`${i}-${a.term}`} className="rounded-lg bg-[#FCEAE1]/60 p-2.5">
                <p className="m-0 font-semibold">{a.term}</p>
                {a.plain?.trim() && <p className="m-0 mt-0.5 text-[#805B58]">{a.plain}</p>}
                {a.detail?.trim() && <p className="m-0 mt-0.5 text-sm text-[#805B58]">{a.detail}</p>}
              </li>
            ))}
          </ul>
        )}
        {children}
      </div>
    </details>
  );
};

const Heading = ({ children }: { children: ReactNode }) => <h4 className="m-0 mb-1.5 text-[15px] font-semibold text-[#54202e]">{children}</h4>;

export const SimpleReading = ({ reading, testId = "simple-reading", note = true, children }: { reading: StructuredReading; testId?: string; note?: boolean; children?: ReactNode }) => {
  const { t } = useTranslation();
  const positives = clean(reading.positives);
  const challenges = clean(reading.challenges);
  const guidance = clean(reading.guidance);

  return (
    <div className="space-y-3 text-left text-[15.5px] leading-relaxed text-[#45232a]" data-testid={testId}>
      {reading.summary?.trim() && (
        <section className="rounded-xl border border-[#B96F58]/50 bg-[#FFF4EC] p-3.5 sm:p-4" data-testid={`${testId}-summary`}>
          <Heading>{t("reading.inShort")}</Heading>
          <p className="m-0">{reading.summary}</p>
        </section>
      )}

      {reading.meaning?.trim() && (
        <section data-testid={`${testId}-meaning`}>
          <Heading>{t("reading.meaning")}</Heading>
          <p className="m-0 text-[#805B58]">{reading.meaning}</p>
        </section>
      )}

      {(positives.length > 0 || challenges.length > 0) && (
        <div className="grid gap-3 min-[560px]:grid-cols-2">
          {positives.length > 0 && (
            <section className="rounded-xl border border-[#54202e]/20 bg-[#FFF8F3] p-3.5" data-testid={`${testId}-positives`}>
              <Heading>{t("reading.positives")}</Heading>
              <ul className="m-0 list-none space-y-1.5 p-0">
                {positives.map((p, i) => (
                  <li key={`${i}-${p}`} className="flex gap-2"><Check className="mt-1 h-4 w-4 shrink-0 text-[#5B7A3A]" aria-hidden /><span>{p}</span></li>
                ))}
              </ul>
            </section>
          )}
          {challenges.length > 0 && (
            <section className="rounded-xl border border-[#54202e]/20 bg-[#FFF8F3] p-3.5" data-testid={`${testId}-challenges`}>
              <Heading>{t("reading.challenges")}</Heading>
              <ul className="m-0 list-none space-y-1.5 p-0">
                {challenges.map((c, i) => (
                  <li key={`${i}-${c}`} className="flex gap-2"><TriangleAlert className="mt-1 h-4 w-4 shrink-0 text-[#B5651D]" aria-hidden /><span>{c}</span></li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {guidance.length > 0 && (
        <section className="rounded-xl border border-[#54202e]/20 bg-[#FCEAE1]/60 p-3.5" data-testid={`${testId}-guidance`}>
          <Heading>{t("reading.guidance")}</Heading>
          <ol className="m-0 list-decimal space-y-1.5 pl-5">
            {guidance.map((s, i) => <li key={`${i}-${s}`}>{s}</li>)}
          </ol>
        </section>
      )}

      {children}

      <AdvancedDetails items={reading.advanced} testId={`${testId}-advanced`} />

      {note && <p className="m-0 text-xs italic text-[#805B58]">{t("reading.note")}</p>}
    </div>
  );
};

export default SimpleReading;
