import { safeHref } from "@/lib/publicContent";
import { formatPaise, type OfferGift } from "./offer";

export interface OfferCardProps {
  title: string;
  description: string;
  pricePaise: number | null;
  compareAtPaise: number | null;
  plan: { name: string; durationDays: number } | null;
  gifts: Pick<OfferGift, "code" | "title" | "description" | "quantity" | "imageUrl">[];
  /** Already formatted, e.g. "5 Feb 2027, 11:59 pm IST". */
  endsAt: string | null;
}

/** How an offer looks to a customer. Presentation only: every value comes from the caller, and nothing is assumed when one is missing. */
export function OfferCard({ title, description, pricePaise, compareAtPaise, plan, gifts, endsAt }: OfferCardProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-home-line bg-home-ivory p-5 text-home-ink">
      <p className="hl-serif break-words text-xl font-bold leading-snug">{title}</p>
      {description && <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-home-muted">{description}</p>}
      <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
        {pricePaise === null ? (
          <span className="text-sm text-home-muted">Price not set</span>
        ) : (
          <>
            <span className="text-3xl font-bold tabular-nums text-home-gerua">{formatPaise(pricePaise)}</span>
            {compareAtPaise !== null && compareAtPaise > pricePaise && (
              <span className="text-sm text-home-muted"><span className="sr-only">Original price </span><s>{formatPaise(compareAtPaise)}</s></span>
            )}
          </>
        )}
      </p>
      {plan && <p className="mt-1 break-words text-sm text-home-muted">{plan.name} for {plan.durationDays} {plan.durationDays === 1 ? "day" : "days"}</p>}
      {gifts.length > 0 && (
        <ul className="mt-4 space-y-3 border-t border-home-line pt-4" aria-label="Gifts included">
          {gifts.map((g) => {
            const img = safeHref(g.imageUrl);
            return (
              <li key={g.code} className="flex items-start gap-3">
                {img && <img src={img} alt="" width={48} height={48} loading="lazy" referrerPolicy="no-referrer" className="h-12 w-12 shrink-0 rounded-lg bg-home-parchment object-cover" />}
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold">{g.quantity > 1 ? `${g.quantity} × ${g.title}` : g.title}</p>
                  {g.description && <p className="break-words text-xs leading-relaxed text-home-muted">{g.description}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {endsAt && <p className="mt-4 text-xs text-home-muted">Offer ends {endsAt}</p>}
    </div>
  );
}
