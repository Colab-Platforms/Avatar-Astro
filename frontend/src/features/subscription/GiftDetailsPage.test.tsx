import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const request = vi.fn();
vi.mock("@/lib/authClient", async (original) => ({ ...(await original<object>()), authRequest: (...a: unknown[]) => request(...a) }));
const place = { name: "Pune", admin1: "Maharashtra", country: "India", latitude: 18.52, longitude: 73.86, timezone: "Asia/Kolkata" };
vi.mock("@/features/ratna/api", () => ({ ratnaApi: { searchLocations: async () => [{ id: "pune", label: "Pune, Maharashtra, India", ...place }] } }));

import { AuthApiError } from "@/lib/authClient";
import { useAuthStore } from "@/store/authStore";
import GiftDetailsPage from "./GiftDetailsPage";

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const birth = { name: "Asha Rao", dateOfBirth: "1990-02-03", birthTime: "06:30", birthTimeUnknown: false, birthPlace: place };
const shipping = { name: "Asha Rao", phone: "9876543210", line1: "12 Test Street", line2: "", landmark: "", pincode: "411001", city: "Pune", state: "Maharashtra", country: "India" };
const person = (id: string, name: string) => ({ id, name, relationship: "Father", dateOfBirth: "1960-05-06", birthTime: null, birthTimeUnknown: true, birthPlace: place });
const item = (code: string, title: string, quantity: number, requirement: string) => ({ code, title, description: "", quantity, imageUrl: null, requirement });
const NOTHING_MISSING = { subscriber: [], shipping: [], billing: [] };
const gift = (over: Json = {}): Json => ({
  orderId: "ord1", orderNumber: "MB-7K2Q9XRT", offerTitle: "Launch offer", status: "NEEDS_DETAILS", revision: 1, editable: true, clarification: null, needs: { subscriberBirth: true, family: 5 },
  missing: { subscriber: ["name", "dateOfBirth", "birthTime", "birthPlace"], shipping: ["name", "phone", "line1", "pincode", "city", "state"], billing: [] },
  items: [item("jap", "Jap Meter", 1, "SHIPPING_ONLY"), item("bracelet", "Horoscope Bracelet", 1, "SUBSCRIBER_BIRTH"), item("kundali", "Printed Kundali", 5, "FAMILY_BIRTH")],
  subscriber: null, members: [], shipping: null, billing: null, contact: { name: "Asha Rao", phone: "9876543210" }, submittedAt: null, requestedKundalis: null, shipment: null, ...over,
});
const ready = (over: Json = {}) => gift({ missing: NOTHING_MISSING, subscriber: birth, shipping, members: [person("m1", "Ravi Rao"), person("m2", "Mira Rao")], revision: 7, ...over });

let stored: Json;
let profile: Json | null;
let sent: { method: string; path: string; body: Json }[];
let answer: (method: string, path: string, body: Json) => unknown;
const refuse = (status: number, code: string, message: string, data: Json = {}) => new AuthApiError(message, status, { code, ...data });

function open() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/dashboard/gifts/ord1"]}><Routes><Route path="/dashboard/gifts/:orderId" element={<GiftDetailsPage />} /></Routes></MemoryRouter>
    </QueryClientProvider>,
  );
}
const section = (name: string) => screen.findByRole("region", { name });
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });
const pickPlace = async (box: HTMLElement) => {
  const input = within(box).getByRole("combobox", { name: "Birthplace" });
  fireEvent.focus(input); type(input, "Pune");
  fireEvent.mouseDown(await screen.findByRole("option", { name: /Pune/ }));
};

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  useAuthStore.setState({ user: { id: "u1", firstName: "Asha", lastName: "Rao", email: "a@example.test", userRoleMappings: [] } as never, accessToken: "a", refreshToken: "r", isAuthenticated: true, hasHydrated: true });
  stored = gift();
  profile = null;
  sent = [];
  answer = () => { stored = { ...stored, revision: stored.revision + 1 }; return { gift: stored }; };
  request.mockReset();
  request.mockImplementation(async (path: string, options: { method?: string; body?: Json } = {}) => {
    if (path === "/me/profile/central") { if (!profile) throw refuse(500, "", "down"); return { profile }; }
    if (!options.method) return { gift: stored };
    sent.push({ method: options.method, path: path.replace("/subscriptions/orders/ord1/gifts", ""), body: options.body ?? {} });
    return answer(options.method, path, options.body ?? {});
  });
});

describe("gift details", () => {
  it("asks only for what this parcel needs", async () => {
    stored = gift({ needs: { subscriberBirth: false, family: 0 }, missing: { ...gift().missing, subscriber: [] }, items: [item("jap", "Jap Meter", 1, "SHIPPING_ONLY")] });
    open();
    expect(await section("Delivery address")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Your birth details" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Printed Kundalis" })).toBeNull();
  });

  it("fills in the saved profile and the order's contact, but sends nothing until Save", async () => {
    profile = { fullName: "Asha Rao", dateOfBirth: "1990-02-03", birthTime: "06:30", birthTimeUnknown: false, birthPlace: place };
    open();
    const you = await section("Your birth details");
    await waitFor(() => expect(within(you).getByLabelText("Full name")).toHaveValue("Asha Rao"));
    expect(within(you).getByLabelText("Date of birth")).toHaveValue("1990-02-03");
    expect(within(you).getByText(/from your profile/i)).toBeInTheDocument();
    expect(within(await section("Delivery address")).getByLabelText("Mobile number")).toHaveValue("9876543210");
    expect(sent).toEqual([]);
    answer = (_m, _p, body) => { stored = { ...stored, subscriber: body.subscriber, missing: { ...stored.missing, subscriber: [] }, revision: 2 }; return { gift: stored }; };
    fireEvent.click(within(you).getByRole("button", { name: "Save" }));
    expect(await within(you).findByRole("button", { name: "Change your birth details" })).toBeInTheDocument();
    expect(sent).toEqual([{ method: "PATCH", path: "", body: { revision: 1, subscriber: birth } }]);
  });

  it("a profile that arrives late never replaces what was typed, and is not claimed to have", async () => {
    let arrive = (_: unknown) => {};
    const usual = request.getMockImplementation()!;
    request.mockImplementation((path: string, o: object) => (path === "/me/profile/central" ? new Promise((ok) => { arrive = ok; }) : usual(path, o)));
    open();
    const you = await section("Your birth details");
    type(within(you).getByLabelText("Full name"), "Mira");
    arrive({ profile: { fullName: "Asha Rao", dateOfBirth: "1990-02-03", birthTime: "06:30", birthTimeUnknown: false, birthPlace: place } });
    await new Promise((ok) => setTimeout(ok, 30));
    expect(within(you).getByLabelText("Full name")).toHaveValue("Mira");
    expect(within(you).getByLabelText("Date of birth")).toHaveValue("");
    expect(within(you).queryByText(/from your profile/i)).toBeNull();
  });

  it("an unfinished section is saved, stays open and names what is missing", async () => {
    open();
    const to = await section("Delivery address");
    type(within(to).getByLabelText("House and street"), "12 Test Street");
    answer = (_m, _p, body) => { stored = { ...stored, shipping: body.shipping, missing: { ...stored.missing, shipping: ["pincode", "city", "state"] }, revision: 2 }; return { gift: stored }; };
    fireEvent.click(within(to).getByRole("button", { name: "Save" }));
    expect(await within(to).findByText(/Saved. Still needed: PIN code, city, state/)).toBeInTheDocument();
    expect(within(to).getByLabelText("House and street")).toHaveValue("12 Test Street");
    expect(sent[0].body.billing).toBeNull();
  });

  it("G6: when a save fails, everything typed is still there, and nothing was put in browser storage", async () => {
    open();
    const to = await section("Delivery address");
    type(within(to).getByLabelText("House and street"), "12 Test Street");
    answer = () => { throw new TypeError("Failed to fetch"); };
    fireEvent.click(within(to).getByRole("button", { name: "Save" }));
    expect(await within(to).findByText(/We could not save. What you typed is still here/)).toBeInTheDocument();
    expect(within(to).getByLabelText("House and street")).toHaveValue("12 Test Street");
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain("12 Test Street");
    answer = (_m, _p, body) => { stored = { ...stored, shipping: { ...shipping, ...body.shipping }, missing: { ...stored.missing, shipping: [] }, revision: 2 }; return { gift: stored }; };
    fireEvent.click(within(to).getByRole("button", { name: "Save" }));
    expect(await within(to).findByRole("button", { name: "Change delivery address" })).toBeInTheDocument();
  });

  it("the server's field errors appear on the fields, and the first one gets the focus", async () => {
    open();
    const to = await section("Delivery address");
    type(within(to).getByLabelText("PIN code"), "12");
    answer = () => { throw refuse(400, "INVALID_FIELDS", "Check the fields", { fields: { "shipping.pincode": "Enter a 6-digit PIN code." } }); };
    fireEvent.click(within(to).getByRole("button", { name: "Save" }));
    expect(await within(to).findByText("Enter a 6-digit PIN code.")).toBeInTheDocument();
    await waitFor(() => expect(within(to).getByLabelText("PIN code")).toHaveFocus());
    expect(within(to).getByLabelText("PIN code")).toHaveAccessibleDescription("Enter a 6-digit PIN code.");
  });

  it("changed on another device: says so, keeps the typing, and the next save uses the new revision", async () => {
    open();
    const to = await section("Delivery address");
    type(within(to).getByLabelText("City"), "Mumbai");
    answer = () => { stored = { ...stored, revision: 9 }; throw refuse(409, "STALE_REVISION", "These details were changed in another window or on another device. Please check them again."); };
    fireEvent.click(within(to).getByRole("button", { name: "Save" }));
    expect(await within(to).findByText(/changed in another window/)).toBeInTheDocument();
    expect(within(to).getByLabelText("City")).toHaveValue("Mumbai");
    answer = () => ({ gift: stored });
    await waitFor(() => { fireEvent.click(within(to).getByRole("button", { name: "Save" })); expect(sent.at(-1)!.body.revision).toBe(9); });
  });

  it("adds a family member with an unknown birth time, and counts them", async () => {
    open();
    const fam = await section("Printed Kundalis");
    expect(within(fam).getByText("0 of 5 family members added")).toBeInTheDocument();
    fireEvent.click(within(fam).getByRole("button", { name: "Add a family member" }));
    type(within(fam).getByLabelText("Full name"), "Ravi Rao");
    type(within(fam).getByLabelText("Relationship to you"), "Father");
    type(within(fam).getByLabelText("Date of birth"), "1960-05-06");
    fireEvent.click(within(fam).getByLabelText(/birth time is not known/));
    await pickPlace(fam);
    answer = () => { stored = { ...stored, members: [person("m1", "Ravi Rao")], revision: 2 }; return { gift: stored }; };
    fireEvent.click(within(fam).getByRole("button", { name: "Add to the list" }));
    expect(await within(fam).findByText("1 of 5 family members added")).toBeInTheDocument();
    const { id: _id, ...body } = person("m1", "Ravi Rao");
    expect(sent).toEqual([{ method: "POST", path: "/family", body }]);
    expect(within(fam).getByText(/Time not known/)).toBeInTheDocument();
  });

  it("'Self' starts from the subscriber's own saved details", async () => {
    stored = gift({ subscriber: birth, missing: { ...gift().missing, subscriber: [] } });
    open();
    const fam = await section("Printed Kundalis");
    fireEvent.click(within(fam).getByRole("button", { name: "Add a family member" }));
    type(within(fam).getByLabelText("Relationship to you"), "Self");
    expect(within(fam).getByLabelText("Full name")).toHaveValue("Asha Rao");
    expect(within(fam).getByLabelText("Exact birth time")).toHaveValue("06:30");
  });

  it("at the limit there is no Add button; removing asks first", async () => {
    stored = ready({ needs: { subscriberBirth: true, family: 2 } });
    open();
    const fam = await section("Printed Kundalis");
    expect(within(fam).queryByRole("button", { name: "Add a family member" })).toBeNull();
    fireEvent.click(within(fam).getByRole("button", { name: "Remove Ravi Rao" }));
    expect(sent).toEqual([]);
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(sent).toEqual([{ method: "DELETE", path: "/family/m1", body: {} }]));
  });

  it("G4: confirming with 2 of 5 says plainly that three stay unused, and needs both ticks", async () => {
    stored = ready();
    open();
    const last = await section("Review and confirm");
    expect(within(last).getByText(/2 printed Kundalis/)).toBeInTheDocument();
    const fewer = within(last).getByRole("checkbox", { name: /Only 2 of the 5 Kundalis will be printed. The other 3 will not be sent/ });
    fireEvent.click(within(last).getByRole("button", { name: "Confirm details" }));
    expect(sent).toEqual([]);
    expect(fewer).toHaveFocus();
    fireEvent.click(fewer);
    fireEvent.click(within(last).getByRole("checkbox", { name: /permission/ }));
    answer = () => { stored = { ...stored, status: "DETAILS_SENT", editable: false, requestedKundalis: 2, submittedAt: "2026-12-29T06:00:00.000Z", revision: 8 }; return { gift: stored }; };
    fireEvent.click(within(last).getByRole("button", { name: "Confirm details" }));
    expect(await screen.findByRole("button", { name: "Change details" })).toBeInTheDocument();
    expect(sent).toEqual([{ method: "POST", path: "/submit", body: { revision: 7, kundaliCount: 2, familyConsent: true, acceptFewer: true } }]);
    expect(document.body.textContent).toContain("2 printed Kundalis");
  });

  it("cannot be confirmed while something is missing or typed but not saved", async () => {
    stored = ready({ missing: { ...NOTHING_MISSING, shipping: ["pincode"] } });
    const first = open();
    expect(await within(await section("Review and confirm")).findByText(/Still needed: delivery address/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm details" })).toBeNull();
    first.unmount();
    stored = ready();
    open();
    const to = await section("Delivery address");
    fireEvent.click(within(to).getByRole("button", { name: "Change delivery address" }));
    type(within(to).getByLabelText("City"), "Mumbai");
    expect(within(await section("Review and confirm")).getByText(/not saved yet: delivery address/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm details" })).toBeNull();
    fireEvent.click(within(to).getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Confirm details" })).toBeInTheDocument();
    expect(within(to).getByText(/Pune/)).toBeInTheDocument();
  });

  it.each([["delivery address", "Change delivery address"], ["family member", "Change Ravi Rao"]])("preparation starts while the %s is open: the reason is said once, and nothing is left to press", async (_what, change) => {
    stored = ready();
    open();
    fireEvent.click(await screen.findByRole("button", { name: change }));
    answer = () => { stored = { ...stored, status: "PREPARING", editable: false, requestedKundalis: 2 }; throw refuse(409, "DETAILS_LOCKED", "Your gifts are already being prepared. Please contact us."); };
    fireEvent.click(screen.getAllByRole("button", { name: "Save" })[0]);
    expect(await screen.findByText("Your last change was not saved.")).toBeInTheDocument();
    expect(screen.getAllByText(/already (being prepared|preparing)/)).toHaveLength(1);
    for (const name of [/^Change/, /^Remove/, /^Add/, /^Save/, /^Confirm/, /^Cancel/]) expect(screen.queryByRole("button", { name })).toBeNull();
  });

  it("cancelled before the form was finished: shows what there is, without blanks or 'null'", async () => {
    stored = gift({ status: "CANCELLED", editable: false, subscriber: { ...birth, birthTime: null, birthPlace: null }, shipping: { ...shipping, city: "", line1: "", state: "" } });
    open();
    expect(await section("Your birth details")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/null|undefined|, India/);
  });

  it("a question from the team is shown first", async () => {
    stored = ready({ status: "NEEDS_CLARIFICATION", clarification: "Is the house number right?" });
    open();
    expect(await screen.findByText("Is the house number right?")).toBeInTheDocument();
  });

  it("shows the courier and a safe tracking link once the parcel has left", async () => {
    stored = ready({ status: "SHIPPED", editable: false, requestedKundalis: 2, shipment: { courier: "Test Courier", trackingNumber: "TC123", trackingUrl: "https://track.example.com/TC123" } });
    open();
    expect(await screen.findByText("Test Courier")).toBeInTheDocument();
    expect(screen.getByText("Tracking number TC123")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /Track parcel/ });
    expect(link).toHaveAttribute("href", "https://track.example.com/TC123");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
  it.each([["PREPARING", /already preparing/], ["SHIPPED", /on their way/], ["CANCELLED", /cancelled/]])("%s: read only, with nothing to press that would fail", async (status, words) => {
    stored = ready({ status, editable: false, requestedKundalis: 2 });
    open();
    expect(await screen.findByText(words)).toBeInTheDocument();
    for (const name of [/^Change/, /^Remove/, /^Add/, /^Save/, /^Confirm/]) expect(screen.queryByRole("button", { name })).toBeNull();
  });
});
