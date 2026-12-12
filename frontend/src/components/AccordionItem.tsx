import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

interface AccordionItemProps {
  /** The always-visible question or heading. */
  title: ReactNode;
  children: ReactNode;
  /** "section": a bordered card with a Cinzel heading (education blocks). "row": a compact question row inside a list (FAQs). */
  variant?: "section" | "row";
  /** Heading level used for the title, for the page outline. */
  as?: "h2" | "h3";
  /** Premium look (gold borders and hover, gold chevron ring). Off by default; used by editorial sections. */
  premium?: boolean;
}

/**
 * Collapsed by default. The answer stays in the page (for search and tests) but is
 * height-collapsed and inert until opened; the chevron turns when expanded.
 */
export default function AccordionItem({ title, children, variant = "row", as: Heading = "h3", premium = false }: AccordionItemProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  // Closed answers must not be reachable by Tab or a screen reader.
  useEffect(() => {
    panelRef.current?.toggleAttribute("inert", !open);
  }, [open]);

  const section = variant === "section";
  return (
    <div
      className={
        premium
          ? section
            ? `rounded-2xl border bg-[#FFF8F3]/90 transition-[border-color,box-shadow] duration-200 motion-reduce:transition-none ${open ? "border-[#B96F58]/60 shadow-[0_12px_30px_-18px_rgba(84,35,15,0.4)]" : "border-[#B96F58]/25 shadow-[0_6px_18px_-14px_rgba(84,35,15,0.3)] hover:border-[#B96F58]/55 hover:shadow-[0_10px_26px_-16px_rgba(84,35,15,0.38)]"}`
            : "group/row border-b border-[#B96F58]/20 last:border-b-0"
          : section
            ? "rounded-2xl border border-[#54202e]/15 bg-[#FFF8F3]/60 transition-colors hover:border-[#54202e]/30"
            : "border-b border-[#54202e]/15 last:border-b-0"
      }
    >
      <Heading className="m-0">
        <button
          type="button"
          id={`${id}-btn`}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          onClick={() => setOpen((o) => !o)}
          className={`flex w-full items-center justify-between gap-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#54202e] ${
            section ? (premium ? "rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4" : "rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5") : "py-3"
          }`}
        >
          <span
            className={
              section
                ? premium
                  ? "text-[16.5px] leading-snug text-[#54202E] sm:text-[18px]"
                  : "text-[16px] leading-snug text-[#54202e] sm:text-[18px]"
                : premium
                  ? "text-[15px] font-semibold leading-snug text-[#54202E] transition-colors group-hover/row:text-[#8E4F43] sm:text-[15.5px]"
                  : "text-[15px] font-semibold leading-snug text-[#45232a] sm:text-[15.5px]"
            }
            style={section ? { fontFamily: "'Cinzel', Georgia, serif" } : undefined}
          >
            {title}
          </span>
          {premium ? (
            <span
              aria-hidden="true"
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-[transform,background-color,border-color] duration-300 motion-reduce:transition-none ${open ? "rotate-180 border-[#B96F58] bg-[#B96F58] text-[#FFF8F3]" : "border-[#B96F58]/45 bg-[#FCEAE1] text-[#8E4F43]"}`}
            >
              <ChevronDown className="h-4 w-4" />
            </span>
          ) : (
            <ChevronDown
              aria-hidden="true"
              className={`h-4 w-4 shrink-0 text-[#54202e] transition-transform duration-300 ${open ? "rotate-180" : ""}`}
            />
          )}
        </button>
      </Heading>
      <div
        ref={panelRef}
        id={`${id}-panel`}
        role="region"
        aria-labelledby={`${id}-btn`}
        className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="overflow-hidden">
          <div className={section ? (premium ? "px-4 pb-5 sm:px-5" : "px-4 pb-4 sm:px-5") : "pb-3.5 pr-9"}>{children}</div>
        </div>
      </div>
    </div>
  );
}
