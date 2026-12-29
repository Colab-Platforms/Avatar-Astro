import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuthHydrated } from "@/features/auth/hooks/useAuthHydrated";
import { checkoutPath, currentKey, OFFERS_KEY, subscriptionApi, type PublicOffer } from "@/features/subscription/api";
import type { PromoOffer } from "@/lib/promoOffers";
import { safeHref } from "@/lib/publicContent";
import { useAuthStore } from "@/store/authStore";

/** The offer from Admin > Promotional Offers in the shape the ad design draws. Only the wording around it is fixed here. */
const toPromoOffer = (o: PublicOffer): PromoOffer => ({
  id: o.id,
  headline: "Subscribe & Get {count} FREE Gifts",
  subtitle: "Subscription Offer",
  autoGiftCount: true,
  ctaText: "Subscribe Now",
  ctaDestination: checkoutPath(o.slug),
  backgroundImageUrl: null,
  gifts: o.gifts.map((g, i) => ({ id: g.code, name: g.title, imageUrl: safeHref(g.imageUrl), quantity: g.quantity, displayOrder: i })),
  // The length is left out of the ads on purpose. To show "Valid for N days" again, use o.plan.durationDays here.
  plan: { price: o.pricePaise / 100, currency: "INR", validityDays: null },
});

/** The offer on sale now, shared by every ad. Null when nothing is on sale or it cannot be read: there is no fallback offer or price. */
export function useHomeOffer(enabled = true): PromoOffer | null {
  const { data } = useQuery({ queryKey: OFFERS_KEY, queryFn: subscriptionApi.offers, staleTime: 60_000, enabled });
  const live = data?.[0];
  return useMemo(() => (live ? toPromoOffer(live) : null), [live]);
}

/** True once we know the visitor may be shown an ad: signed out, or without a running subscription. If that cannot be read, they may. */
export function useMayAdvertise(enabled: boolean): boolean {
  const ready = useAuthHydrated();
  const userId = useAuthStore((s) => (s.isAuthenticated ? s.user?.id : undefined));
  const current = useQuery({ queryKey: currentKey(userId ?? ""), queryFn: subscriptionApi.current, enabled: enabled && ready && !!userId, staleTime: 60_000, retry: false });
  if (!ready) return false;
  return !userId || current.isError || current.data?.length === 0;
}
