import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { X } from "lucide-react";
import GiftTicket from "./GiftTicket";
import { useHomeOffer } from "./useHomeOffer";
import { useHasActiveSubscription } from "@/config/subscriptionOffer.config";

export const POPUP_DELAY_MS = 5000;
/** Never interrupt these flows (matched as path prefixes). The pop-up only opens on "/" anyway. */
const BLOCKED = ["/login", "/register", "/verify-otp", "/forgot-password", "/reset-password", "/onboarding", "/checkout", "/payment", "/subscribe", "/admin"];

/** True once it has opened in this page load, so moving around the site and back does not re-open it. A new visit (page load) shows it again. */
let shownThisVisit = false;

/** Subscription offer modal. Shows on every visit, ~5s after the visitor lands on the homepage (once per page load). */
export default function SubscriptionOfferPopup() {
  const { pathname } = useLocation();
  const { offer, onCtaClick } = useHomeOffer();
  const subscribed = useHasActiveSubscription();
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 680px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 680px)");
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const eligible = pathname === "/" && !BLOCKED.some((p) => pathname.startsWith(p)) && !subscribed && !!offer;

  useEffect(() => {
    if (!eligible || shownThisVisit) return;
    const t = window.setTimeout(() => {
      shownThisVisit = true;
      returnFocus.current = document.activeElement as HTMLElement | null;
      setOpen(true);
    }, POPUP_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [eligible]);

  const close = useCallback(() => {
    setOpen(false);
    returnFocus.current?.focus?.();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const f = document.querySelectorAll<HTMLElement>('[data-popup-root] button, [data-popup-root] a[href]');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey); };
  }, [open, close]);

  // Navigating away from the homepage while open simply closes it.
  useEffect(() => { if (pathname !== "/") setOpen(false); }, [pathname]);

  if (!open || !offer) return null;
  const card = <GiftTicket offer={offer} onCtaClick={(o) => { onCtaClick?.(o); close(); }} />;
  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-3 sm:p-6" data-popup-root data-testid="subscription-popup">
      <style>{POPUP_CSS}</style>
      <div className="spp-overlay absolute inset-0 bg-black/55" onClick={close} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-label="Subscription offer" className="spp-dialog relative">
        <button ref={closeRef} type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 z-20 grid h-7 w-7 place-items-center rounded-full border border-[#E8C26B]/70 bg-[#3a0d1f]/95 text-[#F4D98A] transition hover:bg-[#5a1830] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFF2D4]">
          <X className="h-4 w-4" />
        </button>
        <ScaledCard key={wide ? "wide" : "narrow"} designW={wide ? TICKET_W : 340} maxW={wide ? TICKET_W : 380}>{card}</ScaledCard>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Draws the ticket at a fixed design width (580px side by side, 340px stacked on phones) and scales it as one piece,
 * only when the screen is too small, so the whole ticket is always visible.
 */
const TICKET_W = 580;
function ScaledCard({ children, designW, maxW }: { children: ReactNode; designW: number; maxW: number }) {
  const inner = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: maxW, h: 0, s: maxW / designW });
  useLayoutEffect(() => {
    const measure = () => {
      const natural = inner.current?.offsetHeight ?? 0;
      let s = Math.min(maxW, window.innerWidth * 0.92) / designW;
      if (natural) s = Math.min(s, (window.innerHeight * 0.94) / natural);
      setBox({ s, w: designW * s, h: natural * s });
    };
    measure();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    if (inner.current) ro?.observe(inner.current);
    window.addEventListener("resize", measure);
    return () => { ro?.disconnect(); window.removeEventListener("resize", measure); };
  }, [designW, maxW]);
  return (
    <div style={{ width: box.w, height: box.h || undefined }}>
      <div ref={inner} style={{ width: designW, transform: `scale(${box.s})`, transformOrigin: "top left" }}>{children}</div>
    </div>
  );
}

const POPUP_CSS = `
.spp-dialog{max-width:100%}
@media (prefers-reduced-motion:no-preference){
  .spp-overlay{animation:sppFade .25s ease-out both}
  .spp-dialog{animation:sppPop .3s cubic-bezier(.2,.8,.2,1) both}
}
@keyframes sppFade{from{opacity:0}to{opacity:1}}
@keyframes sppPop{from{opacity:0;transform:scale(.92)}to{opacity:1;transform:none}}
`;

/** Test helper: behaves like a fresh page load. */
export function resetPopupVisit() {
  shownThisVisit = false;
}
