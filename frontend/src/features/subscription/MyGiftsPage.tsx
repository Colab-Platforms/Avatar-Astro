import { useId } from "react";
import { Gift as GiftIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { card, Empty, ErrorBox, Loading, PageHeader } from "@/features/dashboard/library/ui";
import { useSeo } from "@/hooks/useSeo";
import { safeHref } from "@/lib/publicContent";
import { cn } from "@/lib/utils";
import { GIFTS_KEY, subscriptionApi, type GiftPackage, type GiftStatus } from "./api";
import { fmtIstDate, type OfferGift } from "./offer";

const STATUS: Record<GiftStatus, { title: string; text: string }> = {
  NEEDS_DETAILS: { title: "We need some details", text: "Once we have them, we can prepare your gifts." },
  NEEDS_CLARIFICATION: { title: "We have a question about your details", text: "Please check what our team asked, so we can continue." },
  DETAILS_SENT: { title: "We have your details", text: "Our team will check them and start preparing your gifts." },
  PREPARING: { title: "We are preparing your gifts", text: "They will be sent together in one parcel." },
  SHIPPED: { title: "Your gifts are on their way", text: "All your gifts are in one parcel." },
  DELIVERED: { title: "Delivered", text: "We hope you enjoy your gifts." },
  DELAYED: { title: "There is a delay with your parcel", text: "Our team is looking into it and will contact you." },
  CANCELLED: { title: "This parcel was cancelled", text: "The purchase was refunded." },
};

const needs = (g: OfferGift) =>
  g.requirement === "SUBSCRIBER_BIRTH" ? "Needs your birth details"
  : g.requirement === "FAMILY_BIRTH" ? (g.quantity === 1 ? "Needs birth details for one family member" : `Needs birth details for up to ${g.quantity} family members`)
  : "Needs your delivery address";

function Package({ gift }: { gift: GiftPackage }) {
  const id = useId();
  const status = STATUS[gift.status];
  return (
    <section aria-labelledby={id} className={cn(card, "overflow-hidden")}>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="min-w-0 border-b border-[#EBCBBE] bg-[#FCEAE1]/60 p-5 lg:border-b-0 lg:border-r">
          <h2 id={id} className="break-words font-home-serif text-lg font-semibold leading-snug text-[#45232A]">{gift.offerTitle}</h2>
          <p className="mt-4 font-semibold text-[#45232A]">{status.title}</p>
          <p className="mt-1 text-sm leading-relaxed text-[#6E5D4E]">{status.text}</p>
          <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-sm text-[#45232A]">
            <dt className="text-[#6E5D4E]">Order</dt><dd className="font-medium">{gift.orderNumber}</dd>
            <dt className="text-[#6E5D4E]">Bought</dt><dd>{fmtIstDate(gift.purchasedAt)}</dd>
            {gift.subscription && <><dt className="text-[#6E5D4E]">Subscription</dt><dd>Until {fmtIstDate(gift.subscription.endsAt)}</dd></>}
          </dl>
        </div>
        <ul aria-label="Gifts in this parcel" className="min-w-0 divide-y divide-[#EBCBBE] px-5">
          {gift.items.map((g) => {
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
