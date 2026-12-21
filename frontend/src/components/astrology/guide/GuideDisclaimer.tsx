import { Info } from "lucide-react";

/** A quiet, neutral note for the wording that must stay with a section (an informational disclaimer). */
export default function GuideDisclaimer({ children }: { children: string }) {
  return (
    <aside className="mx-auto flex max-w-[880px] items-start gap-3 rounded-2xl border border-[#EBCBBE] bg-[#F5DCD0]/35 p-4 sm:p-5">
      <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#805B58]" strokeWidth={1.7} aria-hidden="true" />
      <p className="text-[14px] leading-relaxed text-[#805B58]">{children}</p>
    </aside>
  );
}
