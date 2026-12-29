import { safeHref } from "@/lib/publicContent";

/** What the ad components draw. It is filled from the live offer in components/promo/useHomeOffer.ts, never by hand. */
export interface PromoGift {
  id: string;
  name: string;
  imageUrl: string | null;
  quantity: number;
  /** Optional sort key (ascending). Gifts without one keep their array order. */
  displayOrder?: number;
}
export interface PromoOffer {
  id: string;
  headline: string;
  subtitle: string | null;
  autoGiftCount: boolean;
  ctaText: string;
  ctaDestination: string | null;
  backgroundImageUrl: string | null;
  gifts: PromoGift[];
  plan: { price: number; currency: string; validityDays: number | null };
}

/** Where Subscribe Now goes. Internal paths and http(s) links only; null means the button is shown but does not navigate. */
export const safeCtaHref = (offer: Pick<PromoOffer, "ctaDestination">): string | null => safeHref(offer.ctaDestination);

/** "Subscribe & Get {count} FREE Gifts" -> "Subscribe & Get 4 FREE Gifts". Singular for one, no "0 gifts" for none. */
export function resolveHeadline(offer: Pick<PromoOffer, "headline" | "autoGiftCount">, giftCount: number): string {
  if (!offer.autoGiftCount || !/\{count\}/.test(offer.headline)) return offer.headline.replace(/\{count\}/g, String(giftCount));
  if (giftCount === 0) return "Subscribe to MyBhagya";
  const text = offer.headline.replace(/\{count\}/g, String(giftCount));
  return giftCount === 1 ? text.replace(/\bGifts\b/, "Gift") : text;
}

export function formatPrice(price: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: Number.isInteger(price) ? 0 : 2 }).format(price);
  } catch {
    return `${currency} ${price}`;
  }
}
