import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthApiError, authRequest } from "@/lib/authClient";
import { peekReturnPath, rememberReturnPath } from "@/lib/returnPath";
import { useAuthStore } from "@/store/authStore";
import OfferBanner from "./OfferBanner";
import OrderStatusPage from "./OrderStatusPage";
import SubscribePage from "./SubscribePage";

vi.mock("@/lib/authClient", async (original) => ({ ...(await original<object>()), authRequest: vi.fn() }));
const request = vi.mocked(authRequest);

const gifts = [
  { code: "jap_meter", title: "Jap Meter", description: "", quantity: 1, imageUrl: null, requirement: "SHIPPING_ONLY" },
  { code: "printed_kundali", title: "Printed Kundali", description: "", quantity: 5, imageUrl: null, requirement: "FAMILY_BIRTH" },
];
const offer = (over = {}) => ({ id: "o1", slug: "launch-offer", versionId: "v1", version: 1, title: "Launch offer", description: "A year with us", pricePaise: 49900, compareAtPaise: null, currency: "INR", purchaseLimit: 1, plan: { code: "y", name: "Yearly", durationDays: 365 }, gifts, startsAt: null, endsAt: null, terms: "These are the terms.", shippingPolicy: "Sent in one parcel.", ...over });
const order = (over = {}) => ({ id: "ord1", orderNumber: "MB-7K2Q9XRT", state: "AWAITING_PAYMENT", extraPaymentUnderReview: false, subscription: null, giftStatus: "NEEDS_DETAILS", amountPaise: 49900, currency: "INR", createdAt: "2026-12-28T10:00:00.000Z", contact: { name: "Asha Rao", email: "asha@example.test", phone: "9876543210" }, offer: { id: "o1", title: "Launch offer", description: "", plan: { code: "y", name: "Yearly", durationDays: 365 }, gifts, terms: "These are the terms.", shippingPolicy: "Sent in one parcel." }, ...over });
const checkout = (over = {}) => ({ provider: "RAZORPAY", keyId: "rzp_test_x", providerOrderId: "order_1", amountPaise: 49900, currency: "INR", timeoutSeconds: 1800, ...over });
const refuse = (status: number, message: string, data?: Record<string, unknown>) => new AuthApiError(message, status, data);

interface Created { offerId?: string; versionId?: string; contact?: { phone: string }; idempotencyKey?: string; resumed?: boolean }
interface RazorpayOptions { order_id: string; handler: (r: object) => void; modal: { ondismiss: () => void } }
const win = window as unknown as { Razorpay?: unknown };

let live: ReturnType<typeof offer> | null;
let down: boolean;
let onCreate: (body: Created) => unknown;
let creates: Created[];
let windows: { options: RazorpayOptions }[];
let stored: ReturnType<typeof order>; // what the server says about the order
let onVerify: () => unknown;
let verified: unknown[];
let checks: number;
let current: unknown[] | null; // subscriptions the customer already has; null when that cannot be read

function signIn(over = {}) {
  useAuthStore.setState({ user: { id: "u1", firstName: "Asha", lastName: "Rao", email: "asha@example.test", phoneNo: "9876543210", profileCompleted: true, userRoleMappings: [], ...over } as never, accessToken: "a", refreshToken: "r", isAuthenticated: true, hasHydrated: true });
}
function open(path = "/subscribe/launch-offer") {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<OfferBanner />} />
          <Route path="/subscribe/:slug" element={<SubscribePage />} />
          <Route path="/subscribe/orders/:id" element={<OrderStatusPage />} />
          <Route path="/login" element={<p>login page</p>} />
          <Route path="/register" element={<p>register page</p>} />
          <Route path="/google-onboarding" element={<p>profile page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const payButton = () => screen.findByRole("button", { name: /^pay ₹/i });
const accept = () => fireEvent.click(screen.getByRole("checkbox", { name: /terms/i }));

beforeEach(() => {
  sessionStorage.clear();
  useAuthStore.setState({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false, hasHydrated: true });
  live = offer();
  down = false;
  creates = [];
  windows = [];
  stored = order();
  verified = [];
  checks = 0;
  current = [];
  onVerify = () => { stored = { ...stored, state: "PAID_ACTIVATING" }; return { order: stored }; };
  onCreate = () => ({ order: order(), checkout: checkout() });
  request.mockReset();
  request.mockImplementation(async (path: string, options: { method?: string; body?: unknown } = {}) => {
    if (down) throw refuse(503, "down");
    if (path === "/subscriptions/current") { if (!current) throw refuse(500, "down"); return { subscriptions: current }; }
    if (path === "/subscription-offers") return { offers: live ? [live] : [] };
    if (path.startsWith("/subscription-offers/")) { if (!live) throw refuse(404, "This offer is not available."); return { offer: live }; }
    if (path === "/subscriptions/orders" && options.method === "POST") { creates.push(options.body as Created); return onCreate(options.body as Created); }
    if (path === "/subscriptions/orders/ord1/resume") { creates.push({ resumed: true }); return onCreate({}); }
    if (path === "/subscriptions/orders/ord1") return { order: stored };
    if (path === "/subscriptions/orders/ord1/verify") { verified.push(options.body); return onVerify(); }
    if (path === "/subscriptions/orders/ord1/check") { checks++; return { order: stored }; }
    throw new Error(`unexpected ${path}`);
  });
  win.Razorpay = function (options: RazorpayOptions) { const w = { options, open: vi.fn() }; windows.push(w); return w; };
});
afterEach(() => { delete win.Razorpay; vi.unstubAllEnvs(); });

describe("signed out", () => {
  it("shows the whole offer, and remembers the page for signing in or registering", async () => {
    open();
    expect(await screen.findByText("₹499")).toBeInTheDocument();
    expect(screen.getByText("5 × Printed Kundali")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^pay/i })).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "Create an account" }));
    expect(await screen.findByText("register page")).toBeInTheDocument();
    expect(peekReturnPath()).toBe("/subscribe/launch-offer");
  });

  it("a Google account without a profile is asked to finish it first", async () => {
    signIn({ profileCompleted: false });
    open();
    fireEvent.click(await screen.findByRole("link", { name: "Complete your profile" }));
    expect(await screen.findByText("profile page")).toBeInTheDocument();
    expect(peekReturnPath()).toBe("/subscribe/launch-offer");
  });
});

describe("paying", () => {
  beforeEach(() => signIn());

  it("sends ids and contact details, never a price, then opens Razorpay with the server's values", async () => {
    rememberReturnPath("/subscribe/launch-offer");
    open();
    const pay = await payButton();
    expect(peekReturnPath()).toBeNull();
    expect(pay).toHaveTextContent("Pay ₹499");
    accept();
    fireEvent.click(pay);
    await waitFor(() => expect(windows).toHaveLength(1));
    expect(creates[0]).toEqual({ offerId: "o1", versionId: "v1", contact: { name: "Asha Rao", email: "asha@example.test", phone: "9876543210" }, acceptedTerms: true, idempotencyKey: expect.stringMatching(/^[\w-]{16,}$/) });
    expect(windows[0].options).toMatchObject({ key: "rzp_test_x", order_id: "order_1", amount: 49900, currency: "INR", timeout: 1800, prefill: { name: "Asha Rao", email: "asha@example.test", contact: "+919876543210" } });
    act(() => windows[0].options.handler({ razorpay_payment_id: "pay_1", razorpay_order_id: "order_1", razorpay_signature: "s" }));
    expect(await screen.findByRole("heading", { name: "Payment received" })).toBeInTheDocument();
    expect(verified).toEqual([{ razorpay_payment_id: "pay_1", razorpay_order_id: "order_1", razorpay_signature: "s" }]);
  });

  it("terms must be accepted, and the first problem gets the focus", async () => {
    open();
    fireEvent.click(await payButton());
    expect(screen.getByRole("checkbox", { name: /terms/i })).toHaveFocus();
    expect(screen.getByText("Accept the terms to continue.")).toBeInTheDocument();
    expect(creates).toHaveLength(0);
  });

  it("C3: a missing phone number is asked for, and the saved profile stays as it is", async () => {
    signIn({ phoneNo: null });
    open();
    const pay = await payButton();
    accept();
    fireEvent.click(pay);
    const phone = screen.getByLabelText("Mobile number");
    expect(phone).toHaveFocus();
    expect(phone).toHaveAccessibleDescription("Enter a 10-digit Indian mobile number.");
    fireEvent.change(phone, { target: { value: "+91 98765 43210" } });
    fireEvent.click(pay);
    await waitFor(() => expect(creates).toHaveLength(1));
    expect(creates[0].contact?.phone).toBe("9876543210");
    expect(useAuthStore.getState().user?.phoneNo).toBeNull();
    expect(request.mock.calls.every(([p]) => String(p).startsWith("/subscription"))).toBe(true);
  });

  it("C4: a double click makes one request", async () => {
    let finish!: (v: unknown) => void;
    onCreate = () => new Promise((r) => { finish = r; });
    open();
    const pay = await payButton();
    accept();
    fireEvent.click(pay);
    fireEvent.click(pay);
    await waitFor(() => expect(creates).toHaveLength(1));
    await act(async () => finish({ order: order(), checkout: checkout() }));
    expect(creates).toHaveLength(1);
    expect(windows).toHaveLength(1);
  });

  it("C5: a new price is shown and must be accepted again before anything is charged", async () => {
    onCreate = (b) => { if (b.versionId === "v1") throw refuse(409, "changed", { code: "OFFER_CHANGED", offer: offer({ versionId: "v2", pricePaise: 69900 }) }); return { order: order({ amountPaise: 69900 }), checkout: checkout({ amountPaise: 69900 }) }; };
    open();
    const pay = await payButton();
    accept();
    fireEvent.click(pay);
    const notice = await screen.findByText(/This offer has changed/);
    await waitFor(() => expect(notice.closest("[tabindex]")).toHaveFocus());
    expect(notice).toHaveTextContent("The price is now ₹699. It was ₹499.");
    expect(await payButton()).toHaveTextContent("Pay ₹699");
    expect(screen.getByRole("checkbox", { name: /terms/i })).not.toBeChecked();
    expect(windows).toHaveLength(0);
    accept();
    fireEvent.click(await payButton());
    await waitFor(() => expect(windows).toHaveLength(1));
    expect(creates[1].versionId).toBe("v2");
    expect(creates[1].idempotencyKey).not.toBe(creates[0].idempotencyKey);
  });

  it("closing Razorpay keeps everything typed, says nothing false, and allows another try with the same key", async () => {
    open();
    const pay = await payButton();
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Asha K Rao" } });
    accept();
    fireEvent.click(pay);
    await waitFor(() => expect(windows).toHaveLength(1));
    act(() => windows[0].options.modal.ondismiss());
    expect(await screen.findByText(/You closed the payment window/)).toBeInTheDocument();
    expect(screen.queryByText(/not been charged|payment failed/i)).toBeNull();
    expect(screen.getByLabelText("Full name")).toHaveValue("Asha K Rao");
    fireEvent.click(await payButton());
    await waitFor(() => expect(creates).toHaveLength(2));
    expect(creates[1].idempotencyKey).toBe(creates[0].idempotencyKey);
  });

  it("an earlier payment being checked: no Pay button, and a link to that order", async () => {
    onCreate = () => { throw refuse(409, "x", { code: "PAYMENT_UNRESOLVED", orderId: "ord1" }); };
    open();
    const pay = await payButton();
    accept();
    fireEvent.click(pay);
    expect(await screen.findByRole("link", { name: "See your order" })).toHaveAttribute("href", "/subscribe/orders/ord1");
    expect(screen.queryByRole("button", { name: /^pay/i })).toBeNull();
  });

  it("a paid repeat goes to the order instead of opening Razorpay", async () => {
    onCreate = () => ({ order: order({ state: "PAID_ACTIVATING" }), checkout: null });
    open();
    const pay = await payButton();
    accept();
    fireEvent.click(pay);
    expect(await screen.findByText("MB-7K2Q9XRT")).toBeInTheDocument();
    expect(windows).toHaveLength(0);
  });

  it("server field errors are shown on the fields; other errors keep the form", async () => {
    onCreate = () => { throw refuse(400, "Please check the highlighted fields.", { fields: { "contact.email": "Enter a valid email address." } }); };
    open();
    const pay = await payButton();
    accept();
    fireEvent.click(pay);
    await waitFor(() => expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Enter a valid email address."));
    onCreate = () => { throw refuse(503, "We could not start the payment. You have not been charged. Please try again.", { code: "PAYMENT_NOT_STARTED" }); };
    fireEvent.click(await payButton());
    expect(await screen.findByText(/could not start the payment/)).toBeInTheDocument();
    expect(await payButton()).toBeInTheDocument();
  });
});

describe("C6 and C9", () => {
  it("no live offer: no price anywhere, and no banner", async () => {
    vi.stubEnv("VITE_SUBSCRIPTION_BANNER", "true");
    live = null;
    const page = open();
    expect(await screen.findByText("This offer is not available")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/₹/);
    page.unmount();
    const { container } = open("/");
    await waitFor(() => expect(request).toHaveBeenCalledWith("/subscription-offers", expect.anything()));
    expect(container).toBeEmptyDOMElement();
  });

  it("the banner shows the live price and leads to checkout, only when it is switched on", async () => {
    const off = open("/");
    expect(off.container).toBeEmptyDOMElement();
    expect(request).not.toHaveBeenCalled();
    off.unmount();
    vi.stubEnv("VITE_SUBSCRIPTION_BANNER", "true");
    open("/");
    const banner = await screen.findByRole("region", { name: "Launch offer" });
    expect(banner).toHaveTextContent("₹499");
    fireEvent.click(within(banner).getByRole("link"));
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
  });

  it("our own wording promises neither delivery everywhere nor premium tools", async () => {
    signIn();
    open();
    await payButton();
    expect(document.body.textContent).not.toMatch(/everywhere|all over india|across india|any pin|every pin|anywhere in india|unlock|premium|free delivery|free shipping/i);
  });

  it("when the offer cannot be loaded, there is a way to try again", async () => {
    down = true; // for longer than the page's own single retry
    open();
    const again = await screen.findByRole("button", { name: "Try again" }, { timeout: 4000 });
    down = false;
    fireEvent.click(again);
    expect(await screen.findByText("₹499")).toBeInTheDocument();
  });
});

describe("C8: buying while a subscription is active", () => {
  const active = { orderId: "old", planName: "Yearly", startsAt: "2026-06-01T06:00:00.000Z", endsAt: "2027-05-31T20:00:00.000Z" };
  const until = (days: number) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" }).format(new Date(Date.now() + days * 86_400_000));

  it("shows both sets of dates before payment, and that nothing is added to the old one", async () => {
    signIn();
    current = [active];
    open();
    await payButton();
    const text = document.body.textContent!;
    expect(text).toContain("Yearly, active until 1 Jun 2027"); // 1:30 am on the 1st in India
    expect(text).toContain(`runs until ${until(live!.plan.durationDays)}`);
    expect(text).toMatch(/does not extend or change/);
  });

  it("says nothing about it when there is none", async () => {
    signIn();
    open();
    await payButton();
    expect(document.body.textContent).not.toMatch(/does not extend/);
  });

  it("if that cannot be read, the customer can still buy and is told the rule", async () => {
    signIn();
    current = null;
    open();
    await payButton();
    expect(screen.getByText(/If you already have a subscription, this one does not extend or change it/)).toBeInTheDocument();
  });
});

describe("order page", () => {
  beforeEach(() => signIn());

  it("shows what was bought at the agreed price, and reopens the same payment", async () => {
    live = offer({ versionId: "v2", pricePaise: 69900 });
    open("/subscribe/orders/ord1");
    expect(await screen.findByText("MB-7K2Q9XRT")).toBeInTheDocument();
    expect(screen.getByText("₹499")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
    await waitFor(() => expect(windows).toHaveLength(1));
    expect(windows[0].options.order_id).toBe("order_1");
  });

  it("while a payment is being checked, says once not to pay again and offers no way to", async () => {
    onCreate = () => { throw refuse(409, "We are still checking your earlier payment for this offer. Please do not pay again.", { code: "PAYMENT_UNRESOLVED", orderId: "ord1" }); };
    open("/subscribe/orders/ord1");
    fireEvent.click(await screen.findByRole("button", { name: "Continue to payment" }));
    await screen.findByText(/still checking your earlier payment/);
    expect(document.body.textContent?.match(/do not pay again/g)).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Continue to payment" })).toBeNull();
  });

  it("never says the payment failed or was not made, because we may not know yet", async () => {
    open("/subscribe/orders/ord1");
    await screen.findByText("MB-7K2Q9XRT");
    expect(document.body.textContent).not.toMatch(/failed|unpaid|not paid/i);
    expect(document.body.textContent).toMatch(/already paid/i);
  });

  it("if our own server cannot be reached after paying, the customer still gets to the order page and is not told it failed", async () => {
    onVerify = () => { throw refuse(0, "network"); };
    open("/subscribe/orders/ord1");
    fireEvent.click(await screen.findByRole("button", { name: "Continue to payment" }));
    await waitFor(() => expect(windows).toHaveLength(1));
    act(() => windows[0].options.handler({ razorpay_payment_id: "pay_1", razorpay_order_id: "order_1", razorpay_signature: "s" }));
    await waitFor(() => expect(verified).toHaveLength(1));
    expect(await screen.findByText(/please do not pay again/i)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/failed|network/i);
  });

  it("while verifying: no way to pay again, and 'Check again' asks and shows the new state", async () => {
    stored = order({ state: "VERIFYING" });
    open("/subscribe/orders/ord1");
    const again = await screen.findByRole("button", { name: "Check again" });
    expect(screen.queryByRole("button", { name: /pay/i })).toBeNull();
    fireEvent.click(again);
    expect(await screen.findByText(/No answer yet/)).toBeInTheDocument();
    stored = order({ state: "PAID_ACTIVATING" });
    fireEvent.click(again);
    expect(await screen.findByRole("heading", { name: "Payment received" })).toBeInTheDocument();
    expect(checks).toBe(2);
  });

  it("notices by itself when the payment is confirmed", async () => {
    stored = order({ state: "VERIFYING" });
    open("/subscribe/orders/ord1");
    await screen.findByRole("heading", { name: "We are confirming your payment" });
    stored = order({ state: "PAID_ACTIVATING" });
    expect(await screen.findByRole("heading", { name: "Payment received" }, { timeout: 5000 })).toBeInTheDocument();
    expect(checks).toBe(0);
  }, 10_000);

  it.each([
    ["ATTEMPT_FAILED", /did not go through/, true],
    ["UNDER_REVIEW", /did not match/, false],
    ["ABANDONED", /was not completed/, false],
    ["DUPLICATE_REVIEW", /additional payment is under review/, false],
    ["REFUNDED", /refunded/, false],
  ])("%s is explained in plain words, and offers payment only when that is right", async (state, words, canPay) => {
    stored = order({ state });
    open("/subscribe/orders/ord1");
    expect((await screen.findAllByText(words)).length).toBeGreaterThan(0);
    expect(!!screen.queryByRole("button", { name: "Continue to payment" })).toBe(canPay);
    expect(document.body.textContent).not.toContain(state);
  });

  it("an extra payment on a good order is mentioned without alarming", async () => {
    stored = order({ state: "PAID_ACTIVATING", extraPaymentUnderReview: true });
    open("/subscribe/orders/ord1");
    expect(await screen.findByRole("heading", { name: "Payment received" })).toBeInTheDocument();
    expect(screen.getByText(/additional payment for this order/)).toBeInTheDocument();
  });

  it("once active: shows until when, and leads to the gifts", async () => {
    stored = order({ state: "ACTIVE", subscription: { startsAt: "2026-12-28T06:00:00.000Z", endsAt: "2027-12-28T20:00:00.000Z" } });
    open("/subscribe/orders/ord1");
    expect(await screen.findByRole("heading", { name: "Your subscription is active" })).toBeInTheDocument();
    expect(screen.getByText(/until 29 Dec 2027/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add gift details" })).toHaveAttribute("href", "/dashboard/gifts/ord1");
  });

  it("once the details are confirmed, it no longer asks for them", async () => {
    stored = order({ state: "ACTIVE", giftStatus: "DETAILS_SENT", subscription: { startsAt: "2026-12-28T06:00:00.000Z", endsAt: "2027-12-28T20:00:00.000Z" } });
    open("/subscribe/orders/ord1");
    expect(await screen.findByText("We have your details.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to My Gifts" })).toHaveAttribute("href", "/dashboard/gifts");
    expect(screen.queryByText(/we need a few details/)).toBeNull();
  });

  it("an order without gifts has no gifts link", async () => {
    stored = order({ state: "ACTIVE", giftStatus: null, subscription: { startsAt: "2026-12-28T06:00:00.000Z", endsAt: "2027-12-28T20:00:00.000Z" } });
    open("/subscribe/orders/ord1");
    await screen.findByRole("heading", { name: "Your subscription is active" });
    expect(screen.queryByRole("link", { name: /gift/i })).toBeNull();
  });
});
