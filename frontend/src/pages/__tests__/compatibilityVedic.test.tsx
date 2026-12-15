// MOCKED: auth, the place picker, the Guna Milan panel (tested in features/kundali) and Ask Divya. Proves the page itself:
// it is Vedic Ashtakoota matching only, name and date are required and birth time and place are optional, and nothing Western is shown.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const PLACE = { id: "1", name: "Delhi", admin1: null, country: "India", latitude: 28.6, longitude: 77.2, timezone: "Asia/Kolkata", label: "Delhi" };
const checkCalls: string[] = [];
vi.mock("@/lib/authedFetch", () => ({
  requireSignIn: () => true,
  SignInRequiredError: class extends Error {},
  authedFetch: vi.fn(async (url: string) => { checkCalls.push(String(url)); return { ok: true, json: async () => ({}) }; }),
}));
vi.mock("@/features/profile/usePrefill", () => ({ usePrefill: () => ({ profile: null, saveNew: vi.fn() }) }));
vi.mock("@/features/guru/AskDivyaSection", () => ({ default: () => <div data-testid="ask-divya" /> }));
vi.mock("@/features/ratna/LocationPicker", () => ({ default: ({ onSelect, error }: { onSelect: (p: unknown) => void; error?: string }) => <><button type="button" onClick={() => onSelect(PLACE)}>pick place</button>{error}</> }));
vi.mock("@/features/kundali/GunaMilanPanel", () => ({
  default: ({ people }: { people: { name: string; time: string; place: unknown }[] }) => <div data-testid="guna-milan-stub">{people.map((p) => `${p.name}@${p.time}@${p.place ? "place" : "none"}`).join("|")}</div>,
}));

import CompatibilityChecker from "../CompatibilityChecker";

const WESTERN = /\b(western|tropical|sun sign|aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)\b/i;
const mount = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><CompatibilityChecker /></MemoryRouter></QueryClientProvider>);
const fill = (idp: string, name: string, d: string, m: string, y: string) => {
  fireEvent.change(document.getElementById(`${idp}-name`)!, { target: { value: name } });
  fireEvent.change(document.getElementById(`${idp}-day`)!, { target: { value: d } });
  fireEvent.change(document.getElementById(`${idp}-month`)!, { target: { value: m } });
  fireEvent.change(document.getElementById(`${idp}-year`)!, { target: { value: y } });
};

beforeEach(() => { checkCalls.length = 0; window.scrollTo = vi.fn() as never; });

describe("Love Compatibility is Vedic Ashtakoota matching", () => {
  it("the form says so, offers no Sun-sign comparison, and mentions nothing Western anywhere on the page", () => {
    mount();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/Discover Your Connection/);
    expect(screen.getByRole("button", { name: /reveal our compatibility/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /compare signs/i })).toBeNull();
    expect(document.body.textContent).not.toMatch(WESTERN);
    expect(screen.getByText(/birth details are used to calculate traditional Vedic compatibility/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull(); // no warning before the visitor tries to submit
  });

  const submit = () => fireEvent.click(screen.getByRole("button", { name: /reveal our compatibility/i }));
  const card = (n: number) => screen.getByTestId(`cc-card-${n}`);
  const result = async () => (await screen.findByTestId("guna-milan-stub", undefined, { timeout: 5000 })).textContent;

  it("requires name and date of birth only, and marks birth time and place as optional", async () => {
    mount();
    submit();
    expect(await screen.findByTestId("cc-nudge")).toHaveTextContent(/highlighted fields/);
    for (const n of [1, 2]) {
      expect(card(n)).toHaveTextContent(/Please enter a name/);
      expect(card(n)).toHaveTextContent(/Please choose the day, month and year/);
      expect(card(n)).toHaveTextContent(/Birth Time \(optional\)/);
      expect(card(n)).toHaveTextContent(/Birth Place \(optional\)/);
      expect(card(n)).not.toHaveTextContent(/\(required\)|Birth time is required|Birthplace is required/);
    }
    expect(document.getElementById("cc1-time")).toHaveAttribute("aria-invalid", "false");
    expect(document.getElementById("cc1-time")).not.toBeRequired();
    expect(checkCalls).toHaveLength(0);
  });

  it("submits with neither birth time nor birthplace, filling nothing in", async () => {
    mount();
    fill("cc1", "Asha", "5", "5", "1990"); fill("cc2", "Ravi", "11", "2", "1989");
    submit();
    expect(await result()).toBe("Asha@@none|Ravi@@none");
    expect(checkCalls.some((u) => u.endsWith("/compatibility/check"))).toBe(true);
  }, 15000);

  it("submits one complete and one partial person exactly as entered", async () => {
    mount();
    fill("cc1", "Asha", "5", "5", "1990"); fill("cc2", "Ravi", "11", "2", "1989");
    fireEvent.change(document.getElementById("cc1-time")!, { target: { value: "10:00" } });
    fireEvent.click(screen.getAllByText("pick place")[0]);
    submit();
    expect(await result()).toBe("Asha@10:00@place|Ravi@@none");
  }, 15000);

  it("with both people complete it goes to the Guna Milan result for exactly those two people, with no Western wording", async () => {
    mount();
    fill("cc1", "Asha", "5", "5", "1990"); fill("cc2", "Ravi", "11", "2", "1989");
    fireEvent.change(document.getElementById("cc1-time")!, { target: { value: "10:00" } });
    fireEvent.change(document.getElementById("cc2-time")!, { target: { value: "06:30" } });
    fireEvent.click(screen.getAllByText("pick place")[0]); fireEvent.click(screen.getAllByText("pick place")[1]);
    fireEvent.click(screen.getByRole("button", { name: /reveal our compatibility/i }));
    const stub = await screen.findByTestId("guna-milan-stub", undefined, { timeout: 5000 });
    expect(stub).toHaveTextContent("Asha@10:00@place|Ravi@06:30@place");
    expect(checkCalls.some((u) => u.endsWith("/compatibility/check"))).toBe(true);
    expect(screen.getByTestId("cc-results")).toHaveTextContent(/Love Compatibility/i);
    expect(screen.getByTestId("cc-results")).toHaveTextContent(/A reading for two/i);
    expect(screen.getByText(/How this match was made/i)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(WESTERN);
    await waitFor(() => expect(screen.getByTestId("ask-divya")).toBeInTheDocument());
  }, 15000);
});
