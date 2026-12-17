import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";

export interface AccordionRowProps {
  title: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  /** Heading level of the question, for the page outline. */
  as?: "h3" | "h4";
}

/**
 * One disclosure row: a full-width button with a plus/minus mark and a height-animated panel.
 * It carries no border of its own; the container supplies the dividers, so rows can sit in one card or in a grid.
 * A closed panel stays in the document but is inert, so it cannot be reached by Tab or a screen reader.
 */
export function AccordionRow({ title, children, defaultOpen = false, as: Heading = "h3" }: AccordionRowProps) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panelRef.current?.toggleAttribute("inert", !open);
  }, [open]);

  return (
    <div>
      <Heading className="m-0">
        <button
          type="button"
          id={`${id}-btn`}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          onClick={() => setOpen((o) => !o)}
          className="group flex min-h-[56px] w-full items-center justify-between gap-4 py-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8E4F43]"
        >
          <span className="text-[16px] font-semibold leading-snug text-[#54202E] transition-colors group-hover:text-[#8E4F43] motion-reduce:transition-none sm:text-[17px]">
            {title}
          </span>
          <span
            aria-hidden="true"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors duration-200 motion-reduce:transition-none ${open ? "border-[#B96F58] bg-[#B96F58] text-[#FFF8F3]" : "border-[#D9A38F] text-[#8E4F43]"}`}
          >
            {open ? <Minus className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </span>
        </button>
      </Heading>
      <div
        ref={panelRef}
        id={`${id}-panel`}
        role="region"
        aria-labelledby={`${id}-btn`}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
      >
        <div className="overflow-hidden">
          <div className="pb-5 pr-2 sm:pr-12">{children}</div>
        </div>
      </div>
    </div>
  );
}

export interface FlatAccordionItem {
  id: string;
  title: ReactNode;
  content: ReactNode;
}

/** A single container holding every row, separated by hairline dividers. The row at `openIndex` starts open. */
export default function FlatAccordion({ items, openIndex = 0, className = "" }: { items: FlatAccordionItem[]; openIndex?: number; className?: string }) {
  return (
    <div className={`divide-y divide-[#EBCBBE] rounded-2xl border border-[#EBCBBE] bg-[#FFF8F3] px-5 sm:px-8 ${className}`}>
      {items.map((item, i) => (
        <AccordionRow key={item.id} title={item.title} defaultOpen={i === openIndex}>
          {item.content}
        </AccordionRow>
      ))}
    </div>
  );
}
