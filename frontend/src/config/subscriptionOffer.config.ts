import type { PromoOffer } from "@/lib/promoOffers";

/**
 * TEMPORARY local data for the homepage subscription banner.
 * The backend developer replaces this with the real subscription + offer API response
 * (same PromoOffer shape) - see docs/subscription-banner.md. Price, currency and gifts live here only.
 */
export const LOCAL_SUBSCRIPTION_OFFER: PromoOffer = {
  id: "local-offer",
  version: 1,
  headline: "Subscribe & Get {count} FREE Gifts", // {count} = gifts.length
  subtitle: "Subscription Offer",
  autoGiftCount: true,
  ctaText: "Subscribe Now",
  ctaDestination: null, // no checkout route is confirmed; supply onCtaClick instead
  backgroundImageUrl: null,
  displayLocation: "HOME_BELOW_HERO",
  giftCount: 4,
  gifts: [
    { id: "g1", name: "Digital Jap Meter", description: null, imageUrl: "/images/promo/gift-jap-meter.webp", quantity: 1, giftType: "PHYSICAL", displayOrder: 1 },
    { id: "g2", name: "5 Free Kundlis", description: null, imageUrl: "/images/promo/gift-kundli.webp", quantity: 5, giftType: "ENTITLEMENT", displayOrder: 2 },
    { id: "g3", name: "Horoscope Bracelet", description: null, imageUrl: "/images/promo/gift-bracelet.webp", quantity: 1, giftType: "PHYSICAL", displayOrder: 3 },
    { id: "g4", name: "Shri Yantra", description: null, imageUrl: "/images/promo/gift-shri-yantra.webp", quantity: 1, giftType: "PHYSICAL", displayOrder: 4 },
  ],
  plan: { id: "local-plan", name: "MyBhagya Subscription", price: 499, currency: "INR", validityDays: null, checkoutPath: null },
};

/** Called when Subscribe Now is pressed. Placeholder until the checkout flow is confirmed: wire it here. */
export function handleSubscribeClick(_offer: PromoOffer): void {
  if (import.meta.env.DEV) console.info("[subscription banner] Subscribe Now clicked - checkout not connected yet");
}

/**
 * INTEGRATION POINT: return true when the signed-in user has an active subscription, so the pop-up stays hidden.
 * The subscription module owns that state; until it exists nobody is treated as subscribed.
 */
export function useHasActiveSubscription(): boolean {
  return false;
}
