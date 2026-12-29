import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

const plan = { id: "mock-plan-499", name: "MyBhagya Subscription", price: 499, currency: "INR", validityDays: null, isActive: true, checkoutPath: "/subscribe" };
const gift = (id: string, name: string, order: number) => ({ id, name, description: null, imageUrl: null, quantity: 1, giftType: "PHYSICAL", displayOrder: order, fulfilmentInstructions: null, isActive: true });
const offer = { id: "o1", subscriptionPlanId: plan.id, internalName: "Launch offer", headline: "Subscribe & Get {count} FREE Gifts", subtitle: "Subscription Offer", autoGiftCount: true, ctaText: "Subscribe Now", ctaDestination: null, backgroundImageUrl: null, displayLocation: "HOME_BELOW_HERO", status: "DRAFT", isActive: true, startsAt: null, endsAt: null, version: 0, publishedAt: null, updatedAt: "2026-01-01T00:00:00Z", gifts: [gift("a", "Digital Jap Meter", 0), gift("b", "Shri Yantra", 1)], plan, giftCount: 2, hasUnpublishedChanges: false };

vi.mock("@/lib/authClient", () => ({
  AuthApiError: class extends Error { status = 0; },
  AUTH_API_BASE_URL: "http://x/api",
  authRequest: vi.fn(async (path: string) => {
    if (path.endsWith("/promo-offers/plans")) return { plans: [plan], mock: true };
    if (path.endsWith("/promo-offers/o1")) return offer;
    if (path.endsWith("/promo-offers")) return { items: [offer] };
    return {};
  }),
}));
vi.mock("@/lib/authedFetch", () => ({ authedFetch: vi.fn() }));

import PromoOffersPage, { GiftManagementPage } from "./pages/PromoOffersPage";

describe("Promotional offers admin page", () => {
  it("lists offers, opens one and previews the banner with the plan price and gift count", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={qc}><MemoryRouter><PromoOffersPage /></MemoryRouter></QueryClientProvider>);
    expect(await screen.findByText("Launch offer")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    const preview = await screen.findByTestId("promo-preview");
    await waitFor(() => expect(preview.textContent).toContain("₹499"));
    expect(preview.textContent).toContain("Subscribe & Get 2 FREE Gifts");
    expect(screen.queryAllByTestId("promo-gift-row")).toHaveLength(0); // gifts live under Gift Management
    expect(screen.getByText(/temporary sample data/i)).toBeTruthy();
    // editing the headline updates the preview immediately
    const headline = screen.getByLabelText("Promotional headline");
    fireEvent.change(headline, { target: { value: "Join today" } });
    expect(preview.textContent).toContain("Join today");
  });

  it("Gift Management shows the offer's gifts and the same live preview", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={qc}><MemoryRouter><GiftManagementPage /></MemoryRouter></QueryClientProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Manage gifts" }));
    await waitFor(() => expect(screen.getAllByTestId("promo-gift-row")).toHaveLength(2));
    expect(screen.getByTestId("promo-preview").textContent).toContain("2 FREE Gifts");
  });
});
