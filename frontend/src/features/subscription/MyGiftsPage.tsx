import { useId } from "react";
import { Link } from "react-router-dom";
import { Gift as GiftIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { btn, card, Empty, ErrorBox, ghost, Loading, PageHeader } from "@/features/dashboard/library/ui";
import { useSeo } from "@/hooks/useSeo";
import { safeHref } from "@/lib/publicContent";
import { cn } from "@/lib/utils";
import { GIFTS_KEY, subscriptionApi, type GiftPackage } from "./api";
import { GIFT_ACTION, GIFT_STATUS, giftDetailsPath } from "./giftStatus";
import { fmtIstDate, type OfferGift } from "./offer";

const needs = (g: OfferGift) =>
  g.requirement === "SUBSCRIBER_BIRTH" ? "Needs your birth details"
  : g.requirement === "FAMILY_BIRTH" ? (g.quantity === 1 ? "Needs birth details for one family member" : `Needs birth details for up to ${g.quantity} family members`)
  : "Needs your delivery address";

function Package({ gift }: { gift: GiftPackage }) {
  const id = useId();
  const status = GIFT_STATUS[gift.status];
  const action = GIFT_ACTION[gift.status];
  // After confirming, the parcel holds as many Kundalis as the customer asked for, which can be fewer than they bought.
  const settled = !action && gift.status !== "CANCELLED" && gift.family;
  const items = settled ? gift.items.map((g) => (g.requirement === "FAMILY_BIRTH" ? { ...g, quantity: settled.added } : g)).filter((g) => g.quantity > 0) : gift.items;
  return (
    <section aria-labelledby={id} className={cn(card, "overflow-hidden")}>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="min-w-0 border-b border-[#EBCBBE] bg-[#FCEAE1]/60 p-5 lg:border-b-0 lg:border-r">
          <h2 id={id} className="break-words font-home-serif text-lg font-semibold leading-snug text-[#45232A]">{gift.offerTitle}</h2>
          <p className="mt-4 font-semibold text-[#45232A]">{status.title}</p>
          <p className="mt-1 text-sm leading-relaxed text-[#6E5D4E]">{status.text}</p>
          {action && gift.family && gift.family.added > 0 && <p className="mt-1 text-sm leading-relaxed text-[#6E5D4E]">{gift.family.added} of {gift.family.max} family {gift.family.max === 1 ? "member" : "members"} added so far.</p>}
          {gift.status !== "CANCELLED" && <Link to={giftDetailsPath(gift.orderId)} className={cn(action ? btn : ghost, "mt-4 min-h-[44px]")}>{action ?? "See details"}</Link>}
          <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm text-[#45232A]">
            <dt className="text-[#6E5D4E]">Order</dt><dd className="font-medium">{gift.orderNumber}</dd>
            <dt className="text-[#6E5D4E]">Bought</dt><dd>{fmtIstDate(gift.purchasedAt)}</dd>
            {gift.subscription && <><dt className="text-[#6E5D4E]">Subscription</dt><dd>Until {fmtIstDate(gift.subscription.endsAt)}</dd></>}
          </dl>
        </div>
        <ul aria-label="Gifts in this parcel" className="min-w-0 divide-y divide-[#EBCBBE] px-5">
          {items.map((g) => {
            const img = safeHref(g.imageUrl);
            return (
              <li key={g.code} className="flex items-center gap-3 py-4">
                {img && <img src={img} alt="" width={48} height={48} loading="lazy" referrerPolicy="no-referrer" className="h-12 w-12 shrink-0 rounded-lg bg-[#FCEAE1] object-cover" />}
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-[#45232A]">{g.quantity > 1 ? `${g.quantity} × ${g.title}` : g.title}</p>
                  {gift.status === "NEEDS_DETAILS" && <p className="mt-0.5 text-sm text-[#6E5D4E]">{needs(g)}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Every parcel the customer has bought. Items and quantities come from the purchase, never from the offer as it is today. */
export default function MyGiftsPage() {
  useSeo({ title: "My Gifts | MyBhagya" });
  const { data: gifts, error, isPending, refetch } = useQuery({ queryKey: GIFTS_KEY, queryFn: subscriptionApi.gifts, staleTime: 0 });
  return (
    <>
      <PageHeader title="My Gifts" sub="The gifts that came with your subscriptions, and where they are." />
      {isPending ? <Loading label="Loading your gifts" />
        : !gifts ? <ErrorBox error={error} onRetry={() => void refetch()} />
        : gifts.length === 0 ? <Empty icon={GiftIcon} title="No gifts yet" body="When you buy an offer that includes gifts, you will find them here." />
        : <div className="space-y-5">{gifts.map((g) => <Package key={g.orderId} gift={g} />)}</div>}
    </>
  );
}
