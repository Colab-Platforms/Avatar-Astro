# Subscription promo banner - frontend integration

Homepage banner below the hero, above the astrology tools (`src/pages/Index.tsx` -> `PromoOfferBanner`).

## Files
- `src/components/promo/SubscriptionOfferBanner.tsx` - the reusable banner (presentation only).
- `src/components/promo/PromoOfferBanner.tsx` - homepage slot. Uses local config; `VITE_PROMO_OFFER_SOURCE=api` switches to the offer API.
- `src/config/subscriptionOffer.config.ts` - TEMPORARY local data (price, currency, headline, gifts) and the `handleSubscribeClick` placeholder. Replace with real data / checkout.
- `src/lib/promoOffers.ts` - `PromoOffer` / `PromoGift` types, `formatPrice`, `resolveHeadline`, API hook.

## Component props (`SubscriptionOfferBanner`)
| Prop | Type | Notes |
|---|---|---|
| `offer.plan.price` / `offer.plan.currency` | number / ISO code | formatted with `Intl` (en-IN), e.g. INR 499 -> ₹499 |
| `offer.headline` | string | `{count}` is replaced by the number of gifts |
| `offer.subtitle`, `offer.ctaText` | string | |
| `offer.gifts[]` | `{id, name, imageUrl, quantity, displayOrder?}` | count = `gifts.length`; sorted by `displayOrder`; `quantity > 1` shows ×N unless the name already has the number |
| `offer.backgroundImageUrl` | string \| null | optional photo under the velvet |
| `onCtaClick(offer)` | function | Subscribe Now handler. When set, the banner never navigates itself |
| `visible` | boolean (default true) | false renders nothing |
| `preview`, `className` | | inert button / extra classes |

Without `onCtaClick`, the button uses `offer.ctaDestination` or `plan.checkoutPath`; with neither it is inert (no route is assumed).

## Layout
Container-query based (follows the banner's own width): desktop 35% brand/price/CTA + 65% gifts (~3.1:1 with up to 4 gifts); 5+ gifts wrap into a 3/4-column grid; mobile is a 2-column grid.

## Dev preview
`/?promoGifts=6&promoPrice=1299` overrides gift count and price (dev builds only).

## Integration points for the backend developer
1. Replace `LOCAL_SUBSCRIPTION_OFFER` (or set `VITE_PROMO_OFFER_SOURCE=api`) with the real offer + plan price.
2. Implement `handleSubscribeClick` (or pass `onCtaClick`) once the checkout route is confirmed.
