import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const request = vi.fn();
vi.mock("@/lib/authClient", async (original) => ({ ...(await original<object>()), authRequest: (...a: unknown[]) => request(...a) }));

import MyGiftsPage from "./MyGiftsPage";

const gift = (over: object = {}) => ({
  orderId: "ord1", orderNumber: "MB-7K2Q9XRT", offerTitle: "Launch offer", purchasedAt: "2026-12-28T06:00:00.000Z", status: "NEEDS_DETAILS",
  subscription: { startsAt: "2026-12-28T06:00:00.000Z", endsAt: "2027-12-28T20:00:00.000Z" },
  items: [
    { code: "jap", title: "Jap Meter", description: "", quantity: 1, imageUrl: null, requirement: "SHIPPING_ONLY" },
    { code: "bracelet", title: "Horoscope Bracelet", description: "", quantity: 1, imageUrl: null, requirement: "SUBSCRIBER_BIRTH" },
    { code: "kundali", title: "Printed Kundali", description: "", quantity: 3, imageUrl: null, requirement: "FAMILY_BIRTH" },
  ],
  ...over,
});
const open = (gifts: unknown[]) => {
  request.mockResolvedValue({ gifts });
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><MyGiftsPage /></MemoryRouter></QueryClientProvider>);
};

describe("My Gifts", () => {
  beforeEach(() => { request.mockReset(); });

  it("shows what was really bought, with quantities and what each gift needs", async () => {
    open([gift()]);
    const card = await screen.findByRole("region", { name: "Launch offer" });
    expect(within(card).getByText("MB-7K2Q9XRT")).toBeInTheDocument();
    expect(within(card).getAllByRole("listitem").map((x) => x.textContent)).toEqual([
      "Jap MeterNeeds your delivery address", "Horoscope BraceletNeeds your birth details", "3 × Printed KundaliNeeds birth details for up to 3 family members",
    ]);
    expect(within(card).getByText(/29 Dec 2027/)).toBeInTheDocument(); // 1:30 am on the 29th in India
  });

  it.each([
    ["NEEDS_DETAILS", /We need some details/], ["NEEDS_CLARIFICATION", /We have a question/], ["DETAILS_SENT", /We have your details/], ["PREPARING", /We are preparing/],
    ["SHIPPED", /on their way/], ["DELIVERED", /Delivered/], ["DELAYED", /delay/], ["CANCELLED", /cancelled/],
  ])("%s is said in plain words", async (status, words) => {
    const { container } = open([gift({ status, ...(status === "CANCELLED" ? { subscription: null } : {}) })]);
    expect((await screen.findAllByText(words)).length).toBeGreaterThan(0);
    expect(container.textContent).not.toContain(status);
    if (status !== "NEEDS_DETAILS") expect(container.textContent).not.toContain("Needs your");
  });

  it("leads to the details, and says how far the customer got", async () => {
    open([gift({ family: { added: 2, max: 3 } }), gift({ orderId: "ord2", offerTitle: "Second", status: "DETAILS_SENT", family: { added: 2, max: 3 } }), gift({ orderId: "ord3", offerTitle: "Third", status: "CANCELLED", subscription: null, family: null })]);
    const [first, second, third] = [await screen.findByRole("region", { name: "Launch offer" }), screen.getByRole("region", { name: "Second" }), screen.getByRole("region", { name: "Third" })];
    expect(within(first).getByRole("link", { name: "Add gift details" })).toHaveAttribute("href", "/dashboard/gifts/ord1");
    expect(within(first).getByText("2 of 3 family members added so far.")).toBeInTheDocument();
    expect(within(second).getByRole("link", { name: "See details" })).toHaveAttribute("href", "/dashboard/gifts/ord2");
    expect(within(second).queryByText(/added so far/)).toBeNull();
    expect(within(third).queryByRole("link")).toBeNull();
  });

  it("once confirmed, it counts the Kundalis that will really be printed", async () => {
    open([gift({ status: "PREPARING", family: { added: 2, max: 3 } }), gift({ orderId: "ord2", offerTitle: "None", status: "DETAILS_SENT", family: { added: 0, max: 3 } })]);
    const card = await screen.findByRole("region", { name: "Launch offer" });
    expect(within(card).getByText("2 × Printed Kundali")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "None" })).queryByText(/Printed Kundali/)).toBeNull();
  });

  it("never speaks of credits, balances or downloads", async () => {
    const { container } = open([gift(), gift({ orderId: "ord2", orderNumber: "MB-2" })]);
    await screen.findByText("MB-2");
    expect(container.textContent).not.toMatch(/credit|balance|redeem|download|coin/i);
  });

  it("empty and failed are different, and a failure can be retried", async () => {
    const first = open([]);
    expect(await screen.findByText("No gifts yet")).toBeInTheDocument();
    first.unmount();
    request.mockRejectedValue(new Error("down"));
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><MyGiftsPage /></MemoryRouter></QueryClientProvider>);
    const again = await screen.findByRole("button", { name: "Try again" });
    expect(screen.queryByText("No gifts yet")).toBeNull();
    request.mockResolvedValue({ gifts: [gift()] });
    fireEvent.click(again);
    expect(await screen.findByText("MB-7K2Q9XRT")).toBeInTheDocument();
  });
});
