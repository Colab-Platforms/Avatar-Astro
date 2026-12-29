import SubscriptionOfferBanner from "./SubscriptionOfferBanner";
import { useHomeOffer } from "./useHomeOffer";

/** Home page slot between the hero and the astrology tools. Renders nothing when there is no live offer. */
export default function PromoOfferBanner({ location = "HOME_BELOW_HERO" }: { location?: string }) {
  const { offer, onCtaClick } = useHomeOffer(location);
  if (!offer) return null;
  return (
    <div className="container relative mx-auto px-4 py-6 md:px-6 md:py-8" data-testid="promo-offer-slot">
      <SubscriptionOfferBanner offer={offer} onCtaClick={onCtaClick} />
    </div>
  );
}
