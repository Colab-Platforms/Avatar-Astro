import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const authRequest = vi.hoisted(() => vi.fn());
vi.mock("@/lib/authClient", () => ({
  authRequest,
  AuthApiError: class AuthApiError extends Error { constructor(m: string, public status: number, public data?: Record<string, unknown>) { super(m); } },
  AUTH_API_BASE_URL: "http://test/api",
}));
vi.mock("@/lib/authedFetch", () => ({ authedFetch: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { AuthApiError } from "@/lib/authClient";
import OffersPage from "./OffersPage";
import OfferEditorPage from "./OfferEditorPage";
import { fmtIst, istInputToIso, isoToIstInput } from "./ist";

const gift = (code: string, title: string, over: object = {}) => ({ code, title, description: "", quantity: 1, imageUrl: null, requirement: "SHIPPING_ONLY", ...over });
const version = (over: object = {}) => ({
  id: "v1", versionNumber: 1, state: "PUBLISHED", title: "Launch offer", description: "", planId: "p1", planName: "Premium", planDurationDays: 365, pricePaise: 49900, compareAtPaise: null,
  purchaseLimit: 1, startsAt: null, endsAt: null, terms: "Terms", shippingPolicy: "Shipping", effectiveFrom: "2026-12-20T00:00:00.000Z", publishedAt: "2026-12-20T00:00:00.000Z", changeReason: null,
  gifts: [gift("jap_meter", "Jap Meter"), gift("shri_yantra", "Shri Yantra")], ...over,
});
const detail = (over: object = {}) => ({
  id: "o1", slug: "launch-offer", revision: 3, status: "LIVE", disabledAt: null, archivedAt: null, createdAt: "2026-12-20T00:00:00.000Z", updatedAt: "2026-12-20T00:00:00.000Z",
  live: version(), scheduled: null, draft: null, changes: [], problems: {}, history: [version()], ...over,
});
const plans = { items: [{ id: "p1", code: "premium", name: "Premium", description: "", durationDays: 365, isActive: true }] };
const audit = { items: [{ id: "a1", action: "subscription_offer.publish", actorEmail: "owner@example.com", summary: 'Published v1 of "Launch offer": Price ₹499', createdAt: "2026-12-20T00:00:00.000Z" }], page: 1, pageSize: 20, total: 1, totalPages: 1 };

type Handler = (body: Record<string, unknown>) => unknown;
let routes: Record<string, Handler>;
const sent = (method: string, path: string) => authRequest.mock.calls.filter((c) => (c[1]?.method ?? "GET") === method && c[0] === `/admin/subscriptions${path}`).map((c) => c[1]?.body);

beforeEach(() => {
  routes = { "GET /plans": () => plans, "GET /offers/o1": () => detail(), "GET /offers/o1/audit?page=1": () => audit };
  authRequest.mockReset();
  authRequest.mockImplementation(async (path: string, opts?: { method?: string; body?: Record<string, unknown> }) => {
    const h = routes[`${opts?.method ?? "GET"} ${path.replace("/admin/subscriptions", "")}`];
    if (!h) throw new Error(`unexpected request ${opts?.method ?? "GET"} ${path}`);
    return h(opts?.body ?? {});
  });
});

function Where() { const l = useLocation(); return <p data-testid="where">{l.pathname + l.search}</p>; }
function mount(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/admin/subscriptions/offers" element={<OffersPage />} />
          <Route path="/admin/subscriptions/offers/new" element={<OfferEditorPage />} />
          <Route path="/admin/subscriptions/offers/:id" element={<OfferEditorPage />} />
        </Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("IST times", () => {
  it("converts both ways, across midnight and year end", () => {
    expect(istInputToIso("2027-01-01T00:00")).toBe("2026-12-31T18:30:00.000Z");
    expect(isoToIstInput("2026-12-31T18:30:00.000Z")).toBe("2027-01-01T00:00");
    expect(istInputToIso("")).toBeNull();
    expect(isoToIstInput(null)).toBe("");
    expect(fmtIst("2026-12-31T18:30:00.000Z")).toMatch(/1 Jan 2027.*12:00.*IST/);
  });
});

describe("offer list", () => {
  const row = (over: object) => ({ id: "o1", slug: "launch-offer", title: "Launch offer", status: "LIVE", hasDraft: true, updatedAt: "2026-12-20T00:00:00.000Z", live: { versionNumber: 1, pricePaise: 49900, endsAt: null }, scheduled: { versionNumber: 2, pricePaise: 69900, effectiveFrom: "2027-01-05T00:00:00.000Z" }, ...over });
  const page = (items: unknown[]) => ({ items, page: 1, pageSize: 20, total: items.length, totalPages: 1 });

  it("shows what is on sale, what comes next and unpublished changes", async () => {
    routes["GET /offers?page=1"] = () => page([row({})]);
    mount("/admin/subscriptions/offers");
    const r = (await screen.findByRole("link", { name: "Launch offer" })).closest("tr")!;
    expect(within(r).getByText("On sale")).toBeInTheDocument();
    expect(within(r).getByText("₹499")).toBeInTheDocument();
    expect(within(r).getByText(/₹699/)).toHaveTextContent("5 Jan 2027");
    expect(within(r).getByText("Unpublished changes")).toBeInTheDocument();
  });

  it("starts with an invitation when there are no offers", async () => {
    routes["GET /offers?page=1"] = () => page([]);
    mount("/admin/subscriptions/offers");
    expect(await screen.findByText("No offers yet")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "New offer" })[0]).toHaveAttribute("href", "/admin/subscriptions/offers/new");
  });

  it("filters by status through the address bar", async () => {
    routes["GET /offers?page=1"] = () => page([row({})]);
    routes["GET /offers?status=DISABLED&page=1"] = () => page([]);
    mount("/admin/subscriptions/offers");
    await screen.findByText("Launch offer");
    type("Status", "DISABLED");
    expect(await screen.findByText("No offers match")).toBeInTheDocument();
    expect(screen.getByTestId("where")).toHaveTextContent("status=DISABLED");
  });
});

describe("offer editor", () => {
  it("creates a draft from what was typed, without interpreting the price", async () => {
    let body: Record<string, unknown> | undefined;
    routes["POST /offers"] = (b) => { body = b; return detail({ status: "DRAFT", live: null, history: [], draft: version({ state: "DRAFT", effectiveFrom: null }) }); };
    mount("/admin/subscriptions/offers/new");
    await screen.findByRole("option", { name: /Premium/ });
    type("Title", "Launch offer");
    type("Price (₹)", "499.50");
    type("Subscription plan", "p1");
    click("Add gift");
    type("Gift 1 name", "Jap Meter");
    type("Gift 1 quantity", "2");
    type("Starts (IST, optional)", "2027-01-05T10:00");
    click("Save draft");
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/admin/subscriptions/offers/o1"));
    expect(body).toMatchObject({ title: "Launch offer", price: "499.50", planId: "p1", purchaseLimit: 1, startsAt: "2027-01-05T04:30:00.000Z", endsAt: null, gifts: [{ title: "Jap Meter", quantity: 2, requirement: "SHIPPING_ONLY" }] });
  });

  it("shows the customer's view as the admin types", async () => {
    mount("/admin/subscriptions/offers/o1");
    const preview = await screen.findByRole("region", { name: "What customers see" });
    expect(within(preview).getByText("₹499")).toBeInTheDocument();
    type("Price (₹)", "699");
    expect(within(preview).getByText("₹699")).toBeInTheDocument();
  });

  it("puts server errors beside their fields, focuses the first and keeps the text", async () => {
    routes["PUT /offers/o1/draft"] = () => { throw new AuthApiError("Please check the highlighted fields.", 400, { code: "INVALID_FIELDS", fields: { price: "The price must be between ₹1 and ₹1,00,000.", "gifts.1.quantity": "Enter a whole number from 1 to 50." } }); };
    mount("/admin/subscriptions/offers/o1");
    await screen.findByLabelText("Title");
    type("Price (₹)", "0");
    type("Gift 2 quantity", "0");
    click("Save draft");
    expect(await screen.findByText("The price must be between ₹1 and ₹1,00,000.")).toBeInTheDocument();
    const price = screen.getByLabelText("Price (₹)");
    expect(price).toHaveAttribute("aria-invalid", "true");
    expect(price).toHaveValue("0");
    await waitFor(() => expect(price).toHaveFocus());
    expect(screen.getByLabelText("Gift 2 quantity")).toHaveAccessibleDescription("Enter a whole number from 1 to 50.");
  });

  it("keeps everything typed when saving fails", async () => {
    routes["PUT /offers/o1/draft"] = () => { throw new AuthApiError("Network error. Please check your connection.", 0); };
    mount("/admin/subscriptions/offers/o1");
    await screen.findByLabelText("Title");
    type("Title", "Renamed offer");
    click("Save draft");
    expect(await screen.findByRole("alert")).toHaveTextContent("Network error");
    expect(screen.getByLabelText("Title")).toHaveValue("Renamed offer");
  });

  it("offers a reload when someone else changed the offer, without throwing the text away", async () => {
    routes["PUT /offers/o1/draft"] = () => { throw new AuthApiError("Changed", 409, { code: "STALE_REVISION" }); };
    mount("/admin/subscriptions/offers/o1");
    await screen.findByLabelText("Title");
    type("Title", "Mine");
    click("Save draft");
    expect(await screen.findByRole("alert")).toHaveTextContent("changed somewhere else");
    expect(screen.getByLabelText("Title")).toHaveValue("Mine");
    routes["GET /offers/o1"] = () => detail({ revision: 9, live: version({ title: "Theirs" }) });
    click("Load the latest version");
    await waitFor(() => expect(screen.getByLabelText("Title")).toHaveValue("Theirs"));
  });

  it("saves, then reviews the server's list of changes before publishing", async () => {
    const draft = version({ id: "v2", versionNumber: 2, state: "DRAFT", pricePaise: 69900, effectiveFrom: null });
    routes["PUT /offers/o1/draft"] = () => detail({ revision: 4, draft, changes: ["Price ₹499 → ₹699"] });
    routes["POST /offers/o1/publish"] = () => detail({ revision: 5, live: { ...draft, state: "PUBLISHED" } });
    mount("/admin/subscriptions/offers/o1");
    await screen.findByLabelText("Title");
    type("Price (₹)", "699");
    click("Review and publish");
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Price ₹499 → ₹699");
    expect(dialog).toHaveTextContent("Customers see this as soon as you publish.");
    expect(sent("POST", "/offers/o1/publish")).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText("Reason (optional)"), { target: { value: "New year" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Publish at ₹699" }));
    await waitFor(() => expect(sent("POST", "/offers/o1/publish")).toEqual([{ revision: 4, reason: "New year" }]));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("keeps the button focusable while saving, and saves only once", async () => {
    let finish: (v: unknown) => void = () => {};
    routes["PUT /offers/o1/draft"] = () => new Promise((r) => { finish = r; });
    mount("/admin/subscriptions/offers/o1");
    await screen.findByLabelText("Title");
    type("Title", "Renamed offer");
    click("Save draft");
    const button = await waitFor(() => { const b = screen.getByRole("button", { name: "Save draft" }); expect(b).toHaveAttribute("aria-disabled", "true"); return b; });
    expect(button).not.toHaveAttribute("disabled"); // a disabled button drops keyboard focus, and dialogs could not give it back
    click("Save draft");
    finish(detail({ revision: 4, draft: version({ state: "DRAFT", title: "Renamed offer", effectiveFrom: null }) }));
    expect(await screen.findByText("Draft saved, not published")).toBeInTheDocument();
    expect(sent("PUT", "/offers/o1/draft")).toHaveLength(1);
  });

  it.each([["Turn off", "alertdialog"], ["New plan", "dialog"]])("gives focus back to %s when its dialog is closed", async (name, role) => {
    mount("/admin/subscriptions/offers/o1");
    await screen.findByLabelText("Title");
    const opener = screen.getByRole("button", { name });
    opener.focus();
    fireEvent.click(opener);
    fireEvent.keyDown(await screen.findByRole(role), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole(role)).not.toBeInTheDocument());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("explains a schedule, an end date and turning a disabled offer back on", async () => {
    routes["GET /offers/o1"] = () => detail({ draft: version({ state: "DRAFT", pricePaise: 69900, startsAt: "2099-01-05T00:00:00.000Z", endsAt: "2099-02-05T00:00:00.000Z", effectiveFrom: null }), changes: ["Price ₹499 → ₹699"] });
    const { unmount } = mount("/admin/subscriptions/offers/o1");
    await screen.findByLabelText("Title");
    click("Review and publish");
    let dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent(/Starts 5 Jan 2099/);
    expect(dialog).toHaveTextContent("Until then customers keep seeing ₹499.");
    expect(dialog).toHaveTextContent(/ends on 5 Feb 2099/);
    expect(within(dialog).getByRole("button", { name: "Schedule ₹699" })).toBeInTheDocument();
    unmount();

    routes["GET /offers/o1"] = () => detail({ status: "DISABLED", disabledAt: "2026-12-21T00:00:00.000Z", live: null, scheduled: version({ versionNumber: 2, pricePaise: 79900, effectiveFrom: "2099-03-01T00:00:00.000Z" }), draft: version({ state: "DRAFT", effectiveFrom: null }) });
    mount("/admin/subscriptions/offers/o1");
    await screen.findByLabelText("Title");
    click("Review and publish");
    dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Publishing turns it back on.");
    expect(dialog).toHaveTextContent(/₹799 still takes over on 1 Mar 2099/);
  });

  it("points at what is missing instead of opening the review", async () => {
    routes["GET /offers/o1"] = () => detail({ status: "DRAFT", live: null, history: [], draft: version({ state: "DRAFT", pricePaise: null, effectiveFrom: null }), problems: { price: "Set a price before publishing." } });
    mount("/admin/subscriptions/offers/o1");
    await screen.findByLabelText("Title");
    click("Review and publish");
    expect(await screen.findByText("Set a price before publishing.")).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("reorders gifts with buttons, says so, and keeps focus on the moved gift", async () => {
    mount("/admin/subscriptions/offers/o1");
    await screen.findByLabelText("Gift 1 name");
    click("Move Shri Yantra up");
    expect(screen.getByLabelText("Gift 1 name")).toHaveValue("Shri Yantra");
    expect(screen.getByText("Shri Yantra is now gift 1 of 2.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Move Shri Yantra down" })).toHaveFocus());
    click("Remove Shri Yantra");
    expect(screen.queryByLabelText("Gift 2 name")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Gift 1 name")).toHaveValue("Jap Meter");
  });

  it("asks before turning an offer off", async () => {
    routes["POST /offers/o1/disable"] = () => detail({ revision: 4, status: "DISABLED", disabledAt: "2026-12-28T00:00:00.000Z", live: null });
    mount("/admin/subscriptions/offers/o1");
    await screen.findByLabelText("Title");
    click("Turn off");
    const dialog = await screen.findByRole("alertdialog");
    expect(sent("POST", "/offers/o1/disable")).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Turn off" }));
    await waitFor(() => expect(sent("POST", "/offers/o1/disable")).toEqual([{ revision: 3 }]));
    expect(await screen.findByRole("button", { name: "Turn on" })).toBeInTheDocument();
  });

  it("shows version history and who changed what", async () => {
    mount("/admin/subscriptions/offers/o1");
    expect(await screen.findByText(/Published v1 of/)).toBeInTheDocument();
    expect(screen.getByText("owner@example.com")).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Published versions" })).toHaveTextContent("₹499");
  });

  it("adds a plan without leaving the offer", async () => {
    routes["POST /plans"] = (b) => { const p = { id: "p2", code: "gold", description: "", isActive: true, ...b }; plansNow = { items: [...plans.items, p] }; return p; };
    let plansNow: { items: unknown[] } = plans;
    routes["GET /plans"] = () => plansNow;
    mount("/admin/subscriptions/offers/o1");
    await screen.findByLabelText("Title");
    click("New plan");
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Plan name"), { target: { value: "Gold" } });
    fireEvent.change(within(dialog).getByLabelText("Length in days"), { target: { value: "180" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add plan" }));
    await waitFor(() => expect(screen.getByLabelText("Subscription plan")).toHaveValue("p2"));
    expect(sent("POST", "/plans")).toEqual([{ name: "Gold", durationDays: 180 }]);
  });
});
