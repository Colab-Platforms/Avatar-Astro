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
}

/**
 * Collapsed by default. The answer stays in the page (for search and tests) but is
 * height-collapsed and inert until opened; the chevron turns when expanded.
 */
export default function AccordionItem({ title, children, variant = "row", as: Heading = "h3" }: AccordionItemProps) {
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
        section
          ? "rounded-2xl border border-[#592209]/15 bg-[#FBF5EC]/60 transition-colors hover:border-[#592209]/30"
          : "border-b border-[#592209]/15 last:border-b-0"
      }
    >
      <Heading className="m-0">
        <button
          type="button"
          id={`${id}-btn`}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          onClick={() => setOpen((o) => !o)}
          className={`flex w-full items-center justify-between gap-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#592209] ${
            section ? "rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5" : "py-3"
          }`}
        >
          <span
            className={
              section
                ? "text-[16px] leading-snug text-[#592209] sm:text-[18px]"
                : "text-[15px] font-semibold leading-snug text-[#301607] sm:text-[15.5px]"
            }
            style={section ? { fontFamily: "'Cinzel', Georgia, serif" } : undefined}
          >
            {title}
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 text-[#592209] transition-transform duration-300 ${open ? "rotate-180" : ""}`}
          />
        </button>
      </Heading>
      <div
        ref={panelRef}
        id={`${id}-panel`}
        role="region"
        aria-labelledby={`${id}-btn`}
        className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="overflow-hidden">
          <div className={section ? "px-4 pb-4 sm:px-5" : "pb-3.5 pr-7"}>{children}</div>
        </div>
      </div>
    </div>
  );
}
