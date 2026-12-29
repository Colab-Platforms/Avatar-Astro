import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const authRequest = vi.hoisted(() => vi.fn());
const authedFetch = vi.hoisted(() => vi.fn());
vi.mock("@/lib/authClient", () => ({
  authRequest,
  AuthApiError: class AuthApiError extends Error { constructor(m: string, public status: number, public data?: Record<string, unknown>) { super(m); } },
  AUTH_API_BASE_URL: "http://test/api",
}));
vi.mock("@/lib/authedFetch", () => ({ authedFetch }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { AuthApiError } from "@/lib/authClient";
import OrdersPage from "./OrdersPage";
import FulfilmentPage from "./FulfilmentPage";
import OrderPage from "./OrderPage";
import type { OrderDetail, OrderRow } from "./orders";

const place = { name: "Pune", admin1: "Maharashtra", country: "India", latitude: 18.52, longitude: 73.86, timezone: "Asia/Kolkata" };
const row = (over: Partial<OrderRow> = {}): OrderRow => ({
  id: "o1", orderNumber: "MB-TEST1", createdAt: "2026-12-20T00:00:00.000Z", paidAt: "2026-12-20T00:05:00.000Z", amountPaise: 49900, offerTitle: "Launch offer", customer: { name: "Asha Rao", email: "asha@example.com", phone: "9876543210" },
  state: "ACTIVE", review: null, subscription: { startsAt: "2026-12-20T00:05:00.000Z", endsAt: "2027-12-20T00:05:00.000Z" },
  gift: { stage: "TO_CHECK", items: [{ title: "Jap Meter", quantity: 1 }, { title: "Printed Kundali", quantity: 5 }], family: { added: 2, max: 5 }, courier: null, trackingNumber: null, updatedAt: "2026-12-21T00:00:00.000Z" }, ...over,
});
const lists = (items: OrderRow[], over: object = {}) => ({ items, page: 1, pageSize: 20, total: items.length, totalPages: 1, attention: 0, unmatchedEvents: 0, failedEmails: 0, emailStatus: "ON", stages: { WAITING: 0, ASKED: 0, TO_CHECK: 3, TO_PREPARE: 1, PREPARING: 0, READY: 0, SENT: 0, PROBLEM: 0, RETURNED: 0, DELIVERED: 0, CANCELLED: 0 }, ...over });
type Gift = NonNullable<OrderDetail["gift"]>;
const gift = (over: Partial<Gift> = {}): Gift => ({
  stage: "TO_CHECK", revision: 4, actions: ["verify", "clarify"], held: null, requestedKundalis: 2, submittedAt: "2026-12-21T00:00:00.000Z", familyConsentAt: "2026-12-21T00:00:00.000Z", clarification: null, shipment: null,
  items: [{ id: "i1", title: "Jap Meter", quantity: 1, needed: 1, prepared: 0, requirement: "SHIPPING_ONLY" }, { id: "i2", title: "Printed Kundali", quantity: 5, needed: 2, prepared: 0, requirement: "FAMILY_BIRTH" }],
  subscriber: { name: "Asha Rao", dateOfBirth: "1990-02-03", birthTime: "06:30", birthTimeUnknown: false, birthPlace: place },
  members: [{ id: "m1", name: "Ravi Rao", relationship: "Father", dateOfBirth: "1960-05-06", birthTime: null, birthTimeUnknown: true, birthPlace: place }],
  shipping: { name: "Asha Rao", phone: "9876543210", line1: "12 Test Street", line2: "", landmark: "", pincode: "411001", city: "Pune", state: "Maharashtra", country: "India" }, billing: null, ...over,
});
const detail = (over: Partial<OrderDetail> = {}): OrderDetail => ({
  id: "o1", orderNumber: "MB-TEST1", createdAt: "2026-12-20T00:00:00.000Z", paidAt: "2026-12-20T00:05:00.000Z", amountPaise: 49900, currency: "INR", termsAcceptedAt: "2026-12-20T00:00:00.000Z", state: "ACTIVE",
  customer: { userId: "u1", accountEmail: "asha@example.com", name: "Asha Rao", email: "asha@example.com", phone: "9876543210" }, offer: { id: "f1", versionNumber: 3, title: "Launch offer", plan: { name: "Yearly", durationDays: 365 } }, review: null,
  subscription: { planName: "Yearly", startsAt: "2026-12-20T00:05:00.000Z", endsAt: "2027-12-20T00:05:00.000Z", cancelledAt: null }, check: { lastCheckedAt: null, nextCheckAt: null, attempts: 0 },
  payments: [{ id: "p1", isExtra: false, status: "SUCCESS", amountPaise: 49900, provider: "RAZORPAY", providerOrderId: "order_1", providerPaymentId: "pay_1", createdAt: "2026-12-20T00:00:00.000Z", completedAt: "2026-12-20T00:05:00.000Z", refunds: [] }],
  gift: gift(), emails: [{ id: "e1", type: "SUBSCRIPTION_ACTIVE", recipient: "asha@example.com", state: "PENDING", attempts: 0, lastError: null, sentAt: null, nextAttemptAt: "2026-12-20T00:05:00.000Z", createdAt: "2026-12-20T00:05:00.000Z" }], emailStatus: "ON", notes: [], audit: [], ...over,
});

let routes: Record<string, (body: Record<string, unknown>) => unknown>;
const sent = (method: string, path: string) => authRequest.mock.calls.filter((c) => (c[1]?.method ?? "GET") === method && c[0] === `/admin/subscriptions${path}`).map((c) => c[1]?.body);
const paths = () => authRequest.mock.calls.map((c) => String(c[0]));
beforeEach(() => {
  routes = {};
  authedFetch.mockReset();
  authRequest.mockReset();
  authRequest.mockImplementation(async (path: string, opts?: { method?: string; body?: Record<string, unknown> }) => {
    const key = `${opts?.method ?? "GET"} ${path.replace("/admin/subscriptions", "")}`;
    const h = routes[key] ?? routes[key.replace(/\?.*/, "?")];
    if (!h) throw new Error(`unexpected request ${key}`);
    return h(opts?.body ?? {});
  });
});
afterEach(cleanup);
function Where() { const l = useLocation(); return <p data-testid="where">{l.pathname + l.search}</p>; }
const mount = (path: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin/subscriptions/orders" element={<OrdersPage />} />
        <Route path="/admin/subscriptions/orders/:id" element={<OrderPage />} />
        <Route path="/admin/subscriptions/fulfilment" element={<FulfilmentPage />} />
      </Routes>
      <Where />
    </MemoryRouter>
  </QueryClientProvider>,
);
/** Queries on the returned object leave out the work sheet, which is only for printing. */
const open = async (d: OrderDetail) => { routes["GET /orders/o1"] = () => d; const page = mount("/admin/subscriptions/orders/o1"); await screen.findByRole("heading", { name: d.orderNumber }); return within(page.container); };
const press = (name: string | RegExp, within_: HTMLElement | null = null) => fireEvent.click((within_ ? within(within_) : screen).getByRole("button", { name }));

describe("Subscription Orders", () => {
  it("shows what was paid, the state of the gifts and what needs attention, each order linking to its page", async () => {
    routes["GET /orders?"] = () => lists([row({ review: { reason: "DUPLICATE_PAYMENT", detail: "Extra payment: pay_2" } })], { attention: 1, unmatchedEvents: 2 });
    mount("/admin/subscriptions/orders");
    const table = await screen.findByRole("table", { name: "Subscription orders" });
    expect(within(table).getByRole("link", { name: "MB-TEST1" })).toHaveAttribute("href", "/admin/subscriptions/orders/o1");
    for (const text of ["₹499", "Asha Rao", "Check details", "2 of 5 Kundalis", "Extra payment"]) expect(within(table).getByText(text)).toBeInTheDocument();
    expect(screen.getByText(/2 payment messages from Razorpay/)).toBeInTheDocument();
  });
  it("keeps the search and filters in the address and sends them to the server", async () => {
    routes["GET /orders?"] = () => lists([]);
    mount("/admin/subscriptions/orders?q=asha");
    await screen.findByText("No orders match");
    fireEvent.change(screen.getByLabelText("Payment"), { target: { value: "UNPAID" } });
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("q=asha&payment=UNPAID"));
    await waitFor(() => expect(paths().some((p) => p.includes("q=asha") && p.includes("payment=UNPAID"))).toBe(true));
    const search = screen.getByRole("searchbox");
    search.focus();
    fireEvent.change(search, { target: { value: "" } });
    await waitFor(() => expect(screen.getByTestId("where")).not.toHaveTextContent("q="));
    fireEvent.change(screen.getByLabelText("Payment"), { target: { value: "" } });
    fireEvent.change(search, { target: { value: "ravi" } });
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("q=ravi"));
    expect(search).toHaveFocus(); // the box must not be replaced while somebody types
    fireEvent.click(screen.getByLabelText("Needs attention"));
    await waitFor(() => expect(paths().some((p) => p.includes("attention=1"))).toBe(true));
    search.blur();
    press("Clear filters");
    await waitFor(() => expect(search).toHaveValue(""));
  });
});

describe("Gift Fulfilment", () => {
  it("opens on the details to check, oldest first, with a count for each stage", async () => {
    routes["GET /orders?"] = () => lists([row()]);
    mount("/admin/subscriptions/fulfilment");
    await screen.findByRole("table", { name: "Parcels: Check details" });
    expect(paths()[0]).toContain("stage=TO_CHECK");
    expect(paths()[0]).toContain("sort=oldest");
    expect(screen.getByRole("link", { name: "Check details 3" })).toHaveAttribute("aria-current", "page");
    fireEvent.click(screen.getByRole("link", { name: "To prepare 1" }));
    await waitFor(() => expect(paths().some((p) => p.includes("stage=TO_PREPARE"))).toBe(true));
  });
  it("exports only the stage that is shown, and says when it could not", async () => {
    routes["GET /orders?"] = () => lists([row()], { stages: { ...lists([]).stages, READY: 1 } });
    authedFetch.mockResolvedValue({ ok: false, status: 500, json: async () => ({ message: "Try again later." }) });
    mount("/admin/subscriptions/fulfilment?stage=READY");
    await screen.findByRole("table");
    press("Export addresses");
    expect(await screen.findByRole("alert")).toHaveTextContent("Try again later.");
    expect(authedFetch).toHaveBeenCalledWith("http://test/api/admin/subscriptions/orders/export?stage=READY");
  });
});

describe("one order", () => {
  it("shows the birth details to work from, with an unknown time said plainly, and offers no way to edit the price", async () => {
    const page = await open(detail());
    expect(page.getByText("Ravi Rao").closest("li")).toHaveTextContent("Birth time not known");
    expect(page.getByText("6 May 1960")).toBeInTheDocument();
    expect(page.getByText("12 Test Street")).toBeInTheDocument();
    expect(screen.getByText("Version 3 of the offer")).toBeInTheDocument();
    expect(screen.queryByLabelText(/price|amount/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /paid|captured/i })).toBeNull();
  });
  it("approves the details with the revision that is on the screen, and shows the next step", async () => {
    routes["POST /orders/o1/details/verify"] = () => detail({ gift: gift({ stage: "TO_PREPARE", revision: 5, actions: ["PREPARING", "clarify"] }) });
    await open(detail());
    press("Details are correct");
    await screen.findByRole("button", { name: "Start preparing" });
    expect(sent("POST", "/orders/o1/details/verify")).toEqual([{ revision: 4 }]);
  });
  it("asks before preparation starts, because the customer can no longer change anything", async () => {
    routes["POST /orders/o1/fulfilment"] = () => detail({ gift: gift({ stage: "PREPARING", revision: 6, actions: ["count", "reopen"] }) });
    await open(detail({ gift: gift({ stage: "TO_PREPARE", revision: 5, actions: ["PREPARING", "clarify"] }) }));
    press("Start preparing");
    const box = await screen.findByRole("alertdialog");
    expect(box).toHaveTextContent("can no longer change");
    expect(sent("POST", "/orders/o1/fulfilment")).toEqual([]);
    press("Start preparing", box);
    await waitFor(() => expect(sent("POST", "/orders/o1/fulfilment")).toEqual([{ revision: 5, to: "PREPARING" }]));
    expect(await screen.findByText(/Mark every gift as prepared/)).toBeInTheDocument();
  });
  it("counts prepared gifts up to the confirmed number", async () => {
    const preparing = gift({ stage: "PREPARING", actions: ["count", "reopen"] });
    routes["PATCH /orders/o1/items/i2"] = (b) => detail({ gift: { ...preparing, revision: 5, items: preparing.items.map((i) => (i.id === "i2" ? { ...i, prepared: b.prepared as number } : i)) } });
    await open(detail({ gift: preparing }));
    const select = screen.getByLabelText("Printed Kundali prepared") as HTMLSelectElement;
    expect([...select.options].map((o) => o.value)).toEqual(["0", "1", "2"]);
    fireEvent.change(select, { target: { value: "2" } });
    await waitFor(() => expect((screen.getByLabelText("Printed Kundali prepared") as HTMLSelectElement).value).toBe("2"));
    expect(sent("PATCH", "/orders/o1/items/i2")).toEqual([{ revision: 4, prepared: 2 }]);
  });
  it("takes quick ticks one after another: shown at once, none lost, each with the newest revision", async () => {
    let now = gift({ stage: "PREPARING", actions: ["count", "reopen"] });
    const answers: (() => void)[] = [];
    for (const id of ["i1", "i2"]) routes[`PATCH /orders/o1/items/${id}`] = (b) => new Promise((done) => answers.push(() => { now = { ...now, revision: now.revision + 1, items: now.items.map((i) => (i.id === id ? { ...i, prepared: b.prepared as number } : i)) }; done(detail({ gift: now })); }));
    await open(detail({ gift: now }));
    fireEvent.click(screen.getByLabelText("Jap Meter prepared"));
    fireEvent.change(screen.getByLabelText("Printed Kundali prepared"), { target: { value: "2" } });
    expect(screen.getByLabelText("Jap Meter prepared")).toBeChecked();
    expect(screen.getByLabelText("Printed Kundali prepared")).toHaveValue("2");
    await waitFor(() => expect(answers.length).toBe(1));
    answers[0]();
    await waitFor(() => expect(answers.length).toBe(2));
    answers[1]();
    await waitFor(() => expect(sent("PATCH", "/orders/o1/items/i2")).toEqual([{ revision: 5, prepared: 2 }]));
    expect(sent("PATCH", "/orders/o1/items/i1")).toEqual([{ revision: 4, prepared: 1 }]);
  });
  it("puts a tick back when it could not be saved, and says so", async () => {
    routes["PATCH /orders/o1/items/i1"] = () => { throw new Error("Could not save."); };
    await open(detail({ gift: gift({ stage: "PREPARING", actions: ["count", "reopen"] }) }));
    fireEvent.click(screen.getByLabelText("Jap Meter prepared"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save.");
    await waitFor(() => expect(screen.getByLabelText("Jap Meter prepared")).not.toBeChecked());
  });
  it("keeps what was typed when tracking is refused, next to the field", async () => {
    routes["POST /orders/o1/fulfilment"] = () => { throw new AuthApiError("Please check the highlighted fields.", 400, { code: "INVALID_FIELDS", fields: { trackingUrl: "Enter the full web address, starting with https://" } }); };
    await open(detail({ gift: gift({ stage: "READY", actions: ["SHIPPED", "reopen"] }) }));
    press("Mark as sent");
    const box = await screen.findByRole("alertdialog");
    fireEvent.change(within(box).getByLabelText("Courier"), { target: { value: "Test Courier" } });
    fireEvent.change(within(box).getByLabelText("Tracking number"), { target: { value: "TC1" } });
    fireEvent.change(within(box).getByLabelText("Tracking link (optional)"), { target: { value: "track.example.com" } });
    press("Mark as sent", box);
    await within(box).findByText("Enter the full web address, starting with https://");
    expect(within(box).getByLabelText("Tracking link (optional)")).toHaveAttribute("aria-invalid", "true");
    expect(within(box).getByLabelText("Tracking number")).toHaveValue("TC1");
  });
  it("says why a parcel must not leave yet", async () => {
    await open(detail({ gift: gift({ stage: "READY", actions: ["SHIPPED", "reopen"], held: "REFUND_PENDING" }) }));
    expect(screen.getByText(/A refund is in progress/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark as sent" })).toHaveAttribute("aria-disabled", "true");
  });
  it("shows the new state when somebody else was faster, and says so", async () => {
    let now = detail();
    routes["GET /orders/o1"] = () => now;
    routes["POST /orders/o1/details/verify"] = () => { now = detail({ gift: gift({ stage: "WAITING", revision: 9, actions: ["clarify"] }) }); throw new AuthApiError("This parcel has changed since you opened it. Check it again.", 409, { code: "STALE_REVISION" }); };
    mount("/admin/subscriptions/orders/o1");
    await screen.findByRole("heading", { name: "MB-TEST1" });
    press("Details are correct");
    expect(await screen.findByRole("alert")).toHaveTextContent("has changed since you opened it");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Details are correct" })).toBeNull());
  });
  it("explains a flag and closes it only with a note", async () => {
    routes["POST /orders/o1/close-flag"] = () => detail();
    await open(detail({ review: { reason: "DUPLICATE_PAYMENT", detail: "Extra payment: pay_2" } }));
    expect(screen.getByText("Extra payment: pay_2")).toBeInTheDocument();
    press("Close this flag");
    const box = await screen.findByRole("alertdialog");
    expect(box).toHaveTextContent("does not refund");
    fireEvent.change(within(box).getByLabelText("How was it settled?"), { target: { value: "Refunded in Razorpay" } });
    press("Close this flag", box);
    await waitFor(() => expect(sent("POST", "/orders/o1/close-flag")).toEqual([{ reason: "DUPLICATE_PAYMENT", note: "Refunded in Razorpay" }]));
  });
  it("asks Razorpay about an unpaid order and says what it answered", async () => {
    const unpaid = detail({ state: "AWAITING_PAYMENT", paidAt: null, subscription: null, gift: null });
    routes["POST /orders/o1/check-payment"] = () => ({ answer: "unknown", order: unpaid });
    await open(unpaid);
    press("Check with Razorpay");
    expect(await screen.findByText(/could not be reached/)).toBeInTheDocument();
  });
  it("prints a work sheet with the people and the address, and no payment details", async () => {
    await open(detail());
    const sheet = document.getElementById("work-sheet")!;
    for (const text of ["MB-TEST1", "2 × Printed Kundali", "Ravi Rao", "Birth time not known", "411001"]) expect(sheet).toHaveTextContent(text);
    expect(sheet).not.toHaveTextContent("pay_1");
    expect(sheet).not.toHaveTextContent("₹");
  });
  it("adds a note and keeps it if saving fails", async () => {
    routes["POST /orders/o1/notes"] = () => { throw new Error("offline"); };
    await open(detail());
    fireEvent.change(screen.getByLabelText("Add a note"), { target: { value: "Called the customer" } });
    press("Add note");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByLabelText("Add a note")).toHaveValue("Called the customer");
  });
});

describe("Emails", () => {
  const mail = (over: object) => ({ ...detail().emails[0], ...over });
  it("says in plain words what the customer was told, and offers to repeat only what failed", async () => {
    const failed = detail({ emails: [mail({ id: "e2", type: "PARCEL_SENT", state: "FAILED", attempts: 1, lastError: "validation_error", nextAttemptAt: null }), mail({ id: "e3", type: "GIFT_REMINDER", state: "CANCELLED", nextAttemptAt: null }), mail({ state: "SENT", sentAt: "2026-12-20T00:06:00.000Z", nextAttemptAt: null })] });
    routes["POST /orders/o1/emails/e2/retry"] = () => detail({ emails: [mail({ id: "e2", type: "PARCEL_SENT" })] });
    const page = await open(failed);
    for (const text of ["Purchase confirmation", /^Sent on 20 Dec 2026/, "Not needed any more", "The email service refused it. Check the address."]) expect(page.getByText(text)).toBeInTheDocument();
    expect(page.queryByText("validation_error")).toBeNull();
    expect(page.getAllByRole("button", { name: /^Send again/ })).toHaveLength(1);
    press("Send again: Parcel sent");
    await waitFor(() => expect(page.queryByRole("button", { name: /^Send again/ })).toBeNull());
    expect(page.getByText("Being sent")).toBeInTheDocument();
  });
  it("warns before repeating an email that may have arrived, and says when sending is off", async () => {
    const page = await open(detail({ emailStatus: "OFF", emails: [mail({ state: "FAILED", lastError: "maybe_sent", nextAttemptAt: null }), mail({ id: "e4", type: "GIFT_REMINDER" })] }));
    expect(page.getByText(/may have been sent/)).toBeInTheDocument();
    expect(page.getByText(/switched off/)).toBeInTheDocument();
    expect(page.getByText("Waiting")).toBeInTheDocument();
  });
  it("tells the team that a question is emailed, so it must not hold private details", async () => {
    await open(detail());
    press("Ask the customer");
    expect(await screen.findByRole("alertdialog")).toHaveTextContent("leave out birth details and addresses");
  });
  it("counts failed emails in the order list and shows only those orders", async () => {
    routes["GET /orders?"] = () => lists([row()], { failedEmails: 2 });
    mount("/admin/subscriptions/orders");
    fireEvent.click(await screen.findByRole("button", { name: "Show them" }));
    await waitFor(() => expect(paths().at(-1)).toContain("emails=failed"));
    expect(await screen.findByText(/Only orders with an email/)).toBeInTheDocument();
    press("Clear filters");
    await waitFor(() => expect(screen.getByTestId("where")).not.toHaveTextContent("emails"));
  });
});
