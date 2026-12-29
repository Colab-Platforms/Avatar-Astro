import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { checkoutPath, OFFERS_KEY, subscriptionApi } from "./api";
import { formatPaise } from "./offer";
import { primaryButton } from "./ui";

/** Temporary home page banner, off unless VITE_SUBSCRIPTION_BANNER is "true". While off it makes no request at all. */
export default function OfferBanner() {
  return import.meta.env.VITE_SUBSCRIPTION_BANNER === "true" ? <LiveOfferBanner /> : null;
}

function LiveOfferBanner() {
  const { data } = useQuery({ queryKey: OFFERS_KEY, queryFn: subscriptionApi.offers, staleTime: 60_000 });
  const offer = data?.[0];
  if (!offer) return null;
  return (
    <section className="hl-section relative z-10 w-full" aria-label={offer.title}>
      <div className="container mx-auto px-4 md:px-6">
        <div className="flex flex-col gap-4 rounded-2xl border border-home-line bg-home-ivory p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <h2 className="hl-serif break-words text-xl font-bold text-home-ink">{offer.title}</h2>
            {offer.description && <p className="mt-1 line-clamp-2 break-words text-sm leading-relaxed text-home-muted">{offer.description}</p>}
            <p className="mt-2 text-2xl font-bold tabular-nums text-home-gerua">{formatPaise(offer.pricePaise)}</p>
          </div>
          <Link to={checkoutPath(offer.slug)} className={`${primaryButton} shrink-0`}>See the offer</Link>
        </div>
      </div>
    </section>
  );
}
