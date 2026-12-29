import { useQuery } from "@tanstack/react-query";

/** Public shape of /api/promo-offers/active. The price is whatever the subscription module reports for the plan. */
export interface PromoGift {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  quantity: number;
  giftType: "PHYSICAL" | "DIGITAL" | "ENTITLEMENT" | string;
  /** Optional sort key (ascending). Gifts without one keep their array order. */
  displayOrder?: number;
}
export interface PromoOffer {
  id: string;
  version: number;
  headline: string;
  subtitle: string | null;
  autoGiftCount: boolean;
  ctaText: string;
  ctaDestination: string | null;
  backgroundImageUrl: string | null;
  displayLocation: string;
  giftCount: number;
  gifts: PromoGift[];
  plan: { id: string; name: string; price: number; currency: string; validityDays: number | null; checkoutPath: string | null };
}

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

/**
 * Where Subscribe Now goes: the offer's own destination, else the plan's checkout path from the subscription module.
 * Internal paths and http(s) links only. When neither exists yet, null: the button is shown but does not navigate.
 * A development-only placeholder can be set with VITE_SUBSCRIBE_DEV_ROUTE; it is ignored in production builds.
 */
export function safeCtaHref(offer: Pick<PromoOffer, "ctaDestination" | "plan" | "id">): string | null {
  const pick = (u: string | null | undefined) => {
    if (!u) return null;
    if (u.startsWith("/") && !u.startsWith("//")) return u;
    try {
      const p = new URL(u).protocol;
      return p === "https:" || p === "http:" ? u : null;
    } catch {
      return null;
    }
  };
  const dev = import.meta.env.DEV ? pick(import.meta.env.VITE_SUBSCRIBE_DEV_ROUTE as string | undefined) : null;
  return pick(offer.ctaDestination) ?? pick(offer.plan.checkoutPath) ?? dev;
}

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

/** Temporary development data (VITE_PROMO_OFFER_MOCK=1) until the subscription and promo APIs are live. Never used in production builds. */
export const MOCK_OFFER: PromoOffer = {
  id: "mock-offer",
  version: 1,
  headline: "Subscribe & Get {count} FREE Gifts",
  subtitle: "Subscription Offer",
  autoGiftCount: true,
  ctaText: "Subscribe Now",
  ctaDestination: null,
  backgroundImageUrl: null,
  displayLocation: "HOME_BELOW_HERO",
  giftCount: 4,
  gifts: [
    { id: "g1", name: "Digital Jap Meter", description: null, imageUrl: "/images/promo/gift-jap-meter.webp", quantity: 1, giftType: "PHYSICAL" },
    { id: "g2", name: "5 Free Kundlis", description: null, imageUrl: "/images/promo/gift-kundli.webp", quantity: 5, giftType: "ENTITLEMENT" },
    { id: "g3", name: "Horoscope Bracelet", description: null, imageUrl: "/images/promo/gift-bracelet.webp", quantity: 1, giftType: "PHYSICAL" },
    { id: "g4", name: "Shri Yantra", description: null, imageUrl: "/images/promo/gift-shri-yantra.webp", quantity: 1, giftType: "PHYSICAL" },
  ],
  plan: { id: "mock-plan-499", name: "MyBhagya Subscription", price: 499, currency: "INR", validityDays: null, checkoutPath: null },
};

async function fetchActive(location: string): Promise<PromoOffer | null> {
  if (import.meta.env.DEV && import.meta.env.VITE_PROMO_OFFER_MOCK === "1") return MOCK_OFFER;
  const res = await fetch(`${API}/promo-offers/active?location=${encodeURIComponent(location)}`, { headers: { Accept: "application/json" } });
  if (!res.ok) return null;
  const body = (await res.json()) as { data?: PromoOffer | null };
  return body.data ?? null;
}

/** One request, cached for a minute, no polling. A failed request simply shows no banner. */
export function useActivePromoOffer(location = "HOME_BELOW_HERO", enabled = true) {
  return useQuery<PromoOffer | null, Error>({
    queryKey: ["promo-offer", location],
    queryFn: () => fetchActive(location),
    enabled,
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
