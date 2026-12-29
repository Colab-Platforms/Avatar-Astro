import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SubscriptionOfferBanner, { giftColumns } from "../SubscriptionOfferBanner";
import { resolveHeadline, safeCtaHref, type PromoOffer } from "@/lib/promoOffers";

const OFFER: PromoOffer = {
  id: "o1", headline: "Subscribe & Get {count} FREE Gifts", subtitle: "Subscription Offer", autoGiftCount: true, ctaText: "Subscribe Now",
  ctaDestination: null, backgroundImageUrl: null, gifts: [], plan: { price: 499, currency: "INR", validityDays: null },
};

const make = (n: number, over: Partial<PromoOffer> = {}): PromoOffer => ({
  ...OFFER,
  gifts: Array.from({ length: n }, (_, i) => ({ id: `g${i}`, name: `Gift ${i + 1}`, imageUrl: null, quantity: 1 })),
  ...over,
});
const view = (o: PromoOffer) => render(<MemoryRouter><SubscriptionOfferBanner offer={o} /></MemoryRouter>);

describe("SubscriptionOfferBanner", () => {
  it("derives the headline count from the gifts present", () => {
    for (const n of [3, 4, 5, 6]) {
      const { unmount } = view(make(n));
      expect(screen.getByTestId("promo-headline").textContent).toBe(`Subscribe & Get ${n} FREE Gifts`);
      expect(screen.getAllByRole("listitem")).toHaveLength(n);
      unmount();
    }
  });
  it("shows the plan price, never a banner-owned one", () => {
    view(make(4, { plan: { ...OFFER.plan, price: 699 } }));
    expect(screen.getByTestId("promo-price").textContent).toContain("₹699");
  });
  it("renders no hamper and no empty compartments without gifts", () => {
    view(make(0));
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.getByTestId("promo-headline").textContent).toBe("Subscribe to MyBhagya");
  });
  it("uses singular for one gift and respects a fixed headline when auto count is off", () => {
    expect(resolveHeadline({ headline: "Subscribe & Get {count} FREE Gifts", autoGiftCount: true }, 1)).toBe("Subscribe & Get 1 FREE Gift");
    expect(resolveHeadline({ headline: "Festive offer", autoGiftCount: false }, 4)).toBe("Festive offer");
  });
  it("links the button to the offer destination, and refuses unsafe links", () => {
    view(make(4, { ctaDestination: "/subscribe" }));
    expect(screen.getByRole("link", { name: "Subscribe Now" }).getAttribute("href")).toBe("/subscribe");
    expect(safeCtaHref({ ctaDestination: "javascript:alert(1)" })).toBeNull();
    expect(safeCtaHref({ ctaDestination: "//evil.example" })).toBeNull();
  });
  it("does not navigate, and assumes no route, until a checkout route exists", () => {
    view(make(4));
    expect(screen.queryByRole("link", { name: "Subscribe Now" })).toBeNull();
    expect(screen.getByRole("button", { name: "Subscribe Now" }).getAttribute("aria-disabled")).toBe("true");
  });
  it("lays out one row up to four gifts, then a balanced grid", () => {
    expect(giftColumns(4).cd).toBe(4);
    expect(giftColumns(5).cd).toBe(3);
    expect(giftColumns(6).cd).toBe(3);
    expect(giftColumns(8).cd).toBe(4);
    expect(giftColumns(5).cm).toBe(2);
  });

  it("calls onCtaClick instead of navigating, honours visible=false, and sorts by displayOrder", () => {
    const fn = vi.fn();
    const o = make(3);
    o.gifts = [{ ...o.gifts[0], displayOrder: 3 }, { ...o.gifts[1], displayOrder: 1 }, { ...o.gifts[2], displayOrder: 2 }];
    const { rerender, container } = render(<MemoryRouter><SubscriptionOfferBanner offer={o} onCtaClick={fn} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: o.ctaText }));
    expect(fn).toHaveBeenCalledWith(o);
    const names = Array.from(container.querySelectorAll(".spb-label")).map((e) => e.textContent);
    expect(names[0]).toContain(o.gifts[1].name);
    rerender(<MemoryRouter><SubscriptionOfferBanner offer={o} visible={false} /></MemoryRouter>);
    expect(container.querySelector("section")).toBeNull();
  });
});
