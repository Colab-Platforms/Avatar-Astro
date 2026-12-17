import type { LucideIcon } from "lucide-react";

export interface InsightCard {
  id: string;
  icon: LucideIcon;
  title: string;
  text: string;
}

/** A row of short explainer cards: an outline icon on a soft gold disc, a heading and one or two lines. */
export default function InsightCards({ cards, label }: { cards: InsightCard[]; label: string }) {
  return (
    <ul aria-label={label} className="grid gap-4 sm:grid-cols-3 sm:gap-6">
      {cards.map(({ id, icon: Icon, title, text }) => (
        <li
          key={id}
          className="rounded-2xl border border-[#EBCBBE] bg-[#FFF8F3] p-5 transition-colors duration-200 hover:border-[#D9A38F] motion-reduce:transition-none sm:p-6"
        >
          <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-[#C69A4A]/15 text-[#8E6A22]">
            <Icon className="h-6 w-6" strokeWidth={1.6} />
          </span>
          <h3 className="mt-4 font-home-serif text-[18px] font-semibold leading-snug text-[#54202E]">{title}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-[#805B58]">{text}</p>
        </li>
      ))}
    </ul>
  );
}
