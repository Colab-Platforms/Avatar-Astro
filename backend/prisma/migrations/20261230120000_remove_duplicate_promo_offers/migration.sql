-- 20261228120000_add_promo_offers made a second set of offer tables. The one offer source is promotional_offers and its versions and gifts.
-- Refuses to run if anybody has put data in them; see docs/mybhagya-subscription/ARCHITECTURE.md for what to do then.
DO $$
BEGIN
  LOCK TABLE "promo_offers", "promo_offer_gifts" IN ACCESS EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM "promo_offers") OR EXISTS (SELECT 1 FROM "promo_offer_gifts") THEN
    RAISE EXCEPTION 'promo_offers holds data. Nothing was deleted. Move the offers to Promotional Offers first.';
  END IF;
  DROP TABLE "promo_offer_gifts";
  DROP TABLE "promo_offers";
END $$;
