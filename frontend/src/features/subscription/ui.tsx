import { forwardRef, type ReactNode } from "react";

const button = "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-center text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-home-gold focus-visible:ring-offset-2 aria-disabled:cursor-default aria-disabled:opacity-70";
export const primaryButton = `${button} bg-home-gerua text-home-ivory hover:bg-home-gerua-dark`;
export const secondaryButton = `${button} border border-home-gerua/35 text-home-gerua hover:bg-home-gerua/5`;
export const textLink = "font-semibold text-home-gerua underline underline-offset-2 hover:text-home-gerua-dark";

/** Page frame shared by checkout and the order page. */
export const SubscriptionPage = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="relative z-10 pb-[calc(2rem+clamp(36px,5.5vw,84px))] pt-[88px] sm:pt-24">
    <div className="container mx-auto max-w-5xl px-4">
      <h1 className="t-h1 text-home-gerua">{title}</h1>
      {children}
    </div>
  </div>
);

export const Panel = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="min-w-0 rounded-2xl border border-home-line bg-home-ivory p-5 text-home-ink">
    <h2 className="text-lg font-bold">{title}</h2>
    {children}
  </section>
);

/** A message that needs reading before going on. The page moves focus here, so it is announced and scrolled into view. */
export const Notice = forwardRef<HTMLDivElement, { children: ReactNode }>(({ children }, ref) => (
  <div ref={ref} tabIndex={-1} className="mb-4 space-y-2 break-words rounded-xl border border-home-gold/50 bg-home-parchment px-4 py-3 text-sm leading-relaxed text-home-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-home-gold">
    {children}
  </div>
));
Notice.displayName = "Notice";

export const PageSkeleton = () => (
  <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2" role="status">
    <span className="sr-only">Loading</span>
    <div className="h-80 animate-pulse rounded-2xl bg-home-line/50 motion-reduce:animate-none" />
    <div className="h-80 animate-pulse rounded-2xl bg-home-line/50 motion-reduce:animate-none" />
  </div>
);
