import { useActivePromoOffer, type PromoOffer } from "@/lib/promoOffers";
import { LOCAL_SUBSCRIPTION_OFFER, handleSubscribeClick } from "@/config/subscriptionOffer.config";

const USE_API = import.meta.env.VITE_PROMO_OFFER_SOURCE === "api";

/** Dev-only visual check: /?promoGifts=6&promoPrice=1299 . Never active in production builds. */
function devVariant(base: PromoOffer): PromoOffer {
  if (!import.meta.env.DEV) return base;
  const q = new URLSearchParams(window.location.search);
  const n = Number(q.get("promoGifts"));
  const price = Number(q.get("promoPrice"));
  let o = base;
  if (q.get("promoGifts") !== null && Number.isInteger(n) && n >= 0 && n <= 12) {
    const gifts = Array.from({ length: n }, (_, i) => {
      const src = base.gifts[i % base.gifts.length];
      return { ...src, id: "v" + i, name: i < base.gifts.length ? src.name : `${src.name} ${i + 1}`, displayOrder: i };
    });
    o = { ...o, gifts, giftCount: n };
  }
  if (price > 0) o = { ...o, plan: { ...o.plan, price } };
  return o;
}

/**
 * The single source of the homepage offer, shared by the banner and the pop-up so price, gifts and
 * availability can never differ between them. Local config for now; the API when VITE_PROMO_OFFER_SOURCE=api.
 */
export function useHomeOffer(location = "HOME_BELOW_HERO") {
  const { data } = useActivePromoOffer(location, USE_API);
  const offer = USE_API ? data ?? null : devVariant(LOCAL_SUBSCRIPTION_OFFER);
  return { offer, onCtaClick: USE_API ? undefined : handleSubscribeClick };
}
