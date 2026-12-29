import SubscriptionOfferBanner from "./SubscriptionOfferBanner";
import { useHomeOffer } from "./useHomeOffer";

/** The wide version of the ad, for a page slot. Not placed on any page at the moment: the home page uses the pop-up only. */
export default function PromoOfferBanner() {
  const offer = useHomeOffer();
  if (!offer) return null;
  return (
    <div className="container relative mx-auto px-4 py-6 md:px-6 md:py-8" data-testid="promo-offer-slot">
      <SubscriptionOfferBanner offer={offer} />
    </div>
  );
}
