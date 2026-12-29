# Subscription ad

The ad shows the offer that is on sale now. Price, gifts, pictures and dates are edited in Admin > Subscriptions >
Promotional Offers and nowhere else. With no offer on sale, nothing is shown.

| File | What it does |
|---|---|
| `src/components/promo/SubscriptionOfferPopup.tsx` | The pop-up on the home page: timing, closing, focus. Mounted in `App.tsx` |
| `src/components/promo/GiftTicket.tsx` | The ticket inside the pop-up. Drawing only |
| `src/components/promo/useHomeOffer.ts` | Turns the live offer into what the design draws. The fixed wording (headline, button) is here |
| `src/components/promo/SubscriptionOfferBanner.tsx`, `PromoOfferBanner.tsx` | The wide version. Not on any page; `<PromoOfferBanner />` can be placed anywhere |
| `src/lib/promoOffers.ts` | The shape the design draws, headline and price formatting |

- `{count}` in the headline is the number of different gifts. A quantity above 1 shows as "×5" unless the name already has the number.
- A gift without a picture gets a gift icon. Ready pictures are in `public/images/promo/` (for example `/images/promo/gift-kundli.webp`).
- The pop-up is not shown to a customer whose subscription is running.
- Try it on your computer: `backend/scripts/test-db/README.md`, "Trying the site by hand".
