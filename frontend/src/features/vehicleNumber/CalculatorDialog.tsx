import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import "./vehicle.css";

/**
 * The calculator, opened from the page's call-to-action buttons. It stays mounted while closed (just hidden), so what the
 * visitor has typed is kept if they close it and open it again. Escape, the close button and a click outside all close it;
 * focus moves into the dialog on open and back to the button that opened it on close.
 */
export default function CalculatorDialog({ open, onClose, title, intro, children }: { open: boolean; onClose: () => void; title: string; intro?: string; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement as HTMLElement | null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
      opener.current?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  return (
    <div
      className={`fixed inset-0 z-[70] items-start justify-center overflow-y-auto bg-[#45232A]/55 p-3 backdrop-blur-[2px] sm:p-6 ${open ? "veh-fade flex" : "hidden"}`}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="veh-dialog-h"
        tabIndex={-1}
        className="relative my-auto w-full max-w-[880px] rounded-[20px] bg-[#FFF8F3] p-4 shadow-[0_30px_80px_rgba(69,35,42,0.45)] outline-none sm:p-5 lg:p-6"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#EBCBBE] bg-[#FFF4EC] text-[#54202E] transition-colors hover:bg-[#F5DCD0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] sm:right-4 sm:top-4"
        >
          <X size={18} aria-hidden="true" />
        </button>
        <div className="mx-auto mb-3 max-w-xl px-8 text-center">
          <h2 id="veh-dialog-h" className="text-[clamp(1.15rem,0.95rem+0.9vw,1.5rem)] font-semibold leading-[1.2] tracking-[0.01em] text-[#54202E] [text-wrap:balance]" style={{ fontFamily: "Cinzel, Georgia, serif" }}>{title}</h2>
          {intro && <p className="mt-1.5 text-[13px] leading-snug text-[#805B58]">{intro}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
