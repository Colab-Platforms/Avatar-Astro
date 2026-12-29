import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthApiError, authRequest } from "@/lib/authClient";
import { useAuthStore } from "@/store/authStore";
import SubscriptionOfferPopup, { resetPopupVisit } from "../SubscriptionOfferPopup";

vi.mock("@/lib/authClient", async (original) => ({ ...(await original<object>()), authRequest: vi.fn() }));
const request = vi.mocked(authRequest);

const gift = (code: string, title: string, quantity = 1, imageUrl: string | null = null) => ({ code, title, description: "", quantity, imageUrl, requirement: "SHIPPING_ONLY" });
const offer = (over = {}) => ({
  id: "o1", slug: "launch-offer", versionId: "v1", title: "Launch offer", description: "", pricePaise: 79900, compareAtPaise: null, purchaseLimit: 1,
  plan: { name: "Yearly", durationDays: 365 }, endsAt: null, terms: "", shippingPolicy: "",
  gifts: [gift("z", "Jap Meter", 1, "/images/promo/gift-jap-meter.webp"), gift("a", "Printed Kundali", 5, "javascript:alert(1)")],
  ...over,
});

let offers: unknown[] | null; // null: the server cannot be reached
let current: unknown[] | null;

const view = (path = "/", client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) =>
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <SubscriptionOfferPopup />
        <Link to="/elsewhere">Leave</Link>
        <Routes><Route path="/subscribe/:slug" element={<p>checkout page</p>} /><Route path="*" element={<p>other page</p>} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
/** In small steps: React applies its updates between them, as it would in a browser. */
const wait = async (ms: number) => {
  for (let t = 0; t < ms; t += 250) await act(async () => { await vi.advanceTimersByTimeAsync(250); });
};
const signIn = () => useAuthStore.setState({ user: { id: "u1", firstName: "Asha" } as never, accessToken: "a", refreshToken: "r", isAuthenticated: true });

describe("SubscriptionOfferPopup", () => {
  beforeEach(() => {
    resetPopupVisit();
    vi.useFakeTimers();
    useAuthStore.setState({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false, hasHydrated: true });
    offers = [offer()];
    current = [];
    request.mockReset();
    request.mockImplementation(async (path: string) => {
      const answer = path === "/subscription-offers" ? offers && { offers } : path === "/subscriptions/current" ? current && { subscriptions: current } : null;
      if (!answer) throw new AuthApiError("down", 503);
      return answer;
    });
  });
  afterEach(() => vi.useRealTimers());

  it("opens about 5 seconds after landing, with the published price and gifts, and no length in days", async () => {
    view();
    await wait(4000);
    expect(screen.queryByRole("dialog")).toBeNull();
    await wait(2000);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByTestId("promo-headline")).toHaveTextContent("Subscribe & Get 2 FREE Gifts");
    expect(screen.getByTestId("promo-price")).toHaveTextContent("₹799");
    expect(screen.getByRole("dialog")).not.toHaveTextContent(/days/i);
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Jap Meter", "Printed Kundali×5"]);
    expect(screen.getByAltText("Jap Meter")).toHaveAttribute("src", "/images/promo/gift-jap-meter.webp");
    expect(screen.queryByAltText("Printed Kundali")).toBeNull(); // an unsafe address is never used
  });

  it("the button goes to that offer's checkout and closes the pop-up", async () => {
    view();
    await wait(6000);
    const button = screen.getByRole("link", { name: "Subscribe Now" });
    expect(button).toHaveAttribute("href", "/subscribe/launch-offer");
    fireEvent.click(button);
    expect(screen.getByText("checkout page")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([["nothing is on sale", () => { offers = []; }], ["the offer cannot be read", () => { offers = null; }]])("never opens when %s", async (_name, set) => {
    set();
    view();
    await wait(9000);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.textContent).not.toMatch(/₹/);
  });

  it("stays away from someone with a running subscription, and from nobody else", async () => {
    signIn();
    current = [{ orderId: "ord1", planName: "Yearly", startsAt: "2026-12-01", endsAt: "2027-12-01" }];
    const subscriber = view();
    await wait(9000);
    expect(screen.queryByRole("dialog")).toBeNull();
    subscriber.unmount();
    current = [];
    const customer = view();
    await wait(6000);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    customer.unmount();
    resetPopupVisit();
    current = null; // cannot be read
    view();
    await wait(6000);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("closes, and gives the page its scrolling back, when the offer ends while it is open", async () => {
    const client = new QueryClient();
    view("/", client);
    await wait(6000);
    expect(document.body.style.overflow).toBe("hidden");
    offers = [];
    await act(async () => { await client.invalidateQueries(); });
    await wait(500);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).not.toBe("hidden");
  });

  it("asks for nothing and never opens away from the home page", async () => {
    view("/login");
    await wait(9000);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(request).not.toHaveBeenCalled();
  });

  it("closes with Escape, the close button or by leaving, and opens once per visit", async () => {
    const first = view();
    await wait(6000);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    await wait(9000);
    expect(screen.queryByRole("dialog")).toBeNull();
    first.unmount();
    for (const leave of [() => screen.getByRole("button", { name: "Close" }), () => screen.getByText("Leave")]) {
      resetPopupVisit(); // what a fresh page load does
      const next = view();
      await wait(6000);
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      fireEvent.click(leave());
      expect(screen.queryByRole("dialog")).toBeNull();
      next.unmount();
    }
  });
});
