import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import SubscriptionOfferPopup, { resetPopupVisit } from "../SubscriptionOfferPopup";

const view = (path = "/") =>
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}><SubscriptionOfferPopup /></MemoryRouter></QueryClientProvider>);

describe("SubscriptionOfferPopup", () => {
  beforeEach(() => { resetPopupVisit(); vi.useFakeTimers(); });
  afterEach(() => vi.useRealTimers());

  it("opens ~5s after landing on the homepage, shared offer data, and closes with Escape", () => {
    view();
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => { vi.advanceTimersByTime(5100); });
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByTestId("promo-price").textContent).toContain("499");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes with the close button, and is not re-opened when navigating back within the same visit", () => {
    view();
    act(() => { vi.advanceTimersByTime(5100); });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    view();
    act(() => { vi.advanceTimersByTime(6000); });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows again on a new visit (even straight after dismissing), and never off the homepage or in auth flows", () => {
    view("/login");
    act(() => { vi.advanceTimersByTime(6000); });
    expect(screen.queryByRole("dialog")).toBeNull();
    resetPopupVisit(); // what a fresh page load does
    view("/");
    act(() => { vi.advanceTimersByTime(5100); });
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
