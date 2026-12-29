// Real journeys: open a feature from another page, fill and submit it, then use the site's Back button.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AnimatedRoutes } from "@/App";
import Layout from "@/components/Layout";
import { NavigationProvider } from "@/context/NavigationContext";

const delhi = { id: "1", name: "New Delhi", admin1: "Delhi", country: "India", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata", label: "New Delhi, Delhi, India" };
vi.mock("@/features/ratna/LocationPicker", () => ({
  default: ({ onSelect }: { onSelect: (p: unknown) => void }) => <button type="button" onClick={() => onSelect(delhi)}>Pick Delhi</button>,
}));
vi.mock("@/lib/authedFetch", async (orig) => ({ ...(await orig<object>()), requireSignIn: () => true, authedFetch: async () => ({ ok: true, json: async () => ({}) }) }));
vi.mock("@/features/profile/usePrefill", () => ({ usePrefill: () => ({ profile: null, saveNew: () => undefined }) }));
// The result views have their own tests; here only the walk between form and result matters.
vi.mock("@/features/babyName/BabyNameResults", () => ({ default: () => <div data-testid="baby-result" /> }));
vi.mock("@/features/vehicleNumber/VehicleResults", () => ({ default: () => <div data-testid="vehicle-result" /> }));
vi.mock("@/features/muhurat/MuhuratResults", () => ({ default: () => <div data-testid="muhurat-result" /> }));
vi.mock("@/features/babyName/api", () => ({ babyNameApi: { calculate: async () => ({}) } }));
vi.mock("@/features/vehicleNumber/api", () => ({ vehicleNumberApi: { profile: async () => ({}) } }));
vi.mock("@/features/muhurat/api", () => ({ muhuratApi: { search: async () => ({}) } }));
vi.mock("@/features/ratna/loaderTiming", () => ({ MIN_LOADER_MS: 0 }));
vi.mock("@/features/ratna/api", async (orig) => ({ ...(await orig<object>()), ratnaApi: { calculate: async () => (await import("@/features/ratna/__tests__/fixtures")).dateBased } }));

let path = "";
let nav: (t: string | number) => void = () => undefined;
const Probe = () => {
  path = useLocation().pathname;
  nav = useNavigate() as never;
  return null;
};
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 80)); });
const go = async (to: string) => { await act(async () => { nav(to); }); await settle(); };
const start = async (route: string) => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/blog"]}>
        <NavigationProvider>
          <Probe />
          <Layout>
            <AnimatedRoutes />
          </Layout>
        </NavigationProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await go(route);
};
const back = async () => {
  fireEvent.click(await screen.findByTestId("site-back", {}, { timeout: 5000 }));
  await settle();
};
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = async (name: RegExp | string) => { fireEvent.click(screen.getByRole("button", { name })); await settle(); };

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.scrollTo = vi.fn();
});

describe("Back from an in-page result returns to the form first, then to the previous page", () => {
  it("Baby Name Jyotish", async () => {
    await start("/baby-name-jyotish");
    await screen.findByRole("button", { name: /Find Auspicious Names/ }, { timeout: 5000 });
    type(/Date of Birth/, "2024-03-10");
    type(/Exact Time of Birth/, "09:30");
    await press("Pick Delhi");
    await press(/Find Auspicious Names/);
    expect(screen.getByTestId("baby-result")).toBeInTheDocument();
    await back();
    expect(path).toBe("/baby-name-jyotish");
    expect(screen.queryByTestId("baby-result")).toBeNull();
    expect(screen.getByLabelText(/Date of Birth/)).toHaveValue("2024-03-10"); // as it was filled in
    await back();
    expect(path).toBe("/blog");
  });

  it("Lucky Vehicle Number", async () => {
    await start("/lucky-vehicle-number");
    // The page opens on a landing screen; the calculator form is in a dialog opened by the call-to-action.
    fireEvent.click(await screen.findByRole("button", { name: "Find My Lucky Number" }, { timeout: 8000 }));
    await settle();
    const dialog = await screen.findByRole("dialog", {}, { timeout: 5000 });
    type(/Date of Birth/, "1990-07-14");
    type(/Exact Time of Birth/, "06:45");
    await press("Pick Delhi");
    fireEvent.click(within(dialog).getByRole("button", { name: "Calculate My Lucky Number" }));
    await settle();
    expect(screen.getByTestId("vehicle-result")).toBeInTheDocument();
    await back();
    expect(path).toBe("/lucky-vehicle-number");
    // Back from the result returns to the landing page (the calculator lives in a dialog that opens from it).
    expect(screen.queryByTestId("vehicle-result")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Your Vehicle. Your Lucky Number.");
    await back();
    expect(path).toBe("/blog");
  });

  it("Muhurat Finder: results -> details -> event choice -> previous page", async () => {
    await start("/muhurat-finder");
    fireEvent.click(await screen.findByRole("tab", { name: "Home & property" }, { timeout: 5000 }));
    fireEvent.click(screen.getByText("Griha Pravesh Muhurat"));
    await settle();
    await press("Pick Delhi");
    await press(/Find Muhurat/);
    expect(screen.getByTestId("muhurat-result")).toBeInTheDocument();
    await back();
    expect(screen.queryByTestId("muhurat-result")).toBeNull();
    expect(screen.getByRole("button", { name: /Find Muhurat/ })).toBeInTheDocument();
    await back();
    expect(screen.getByRole("tab", { name: "Home & property" })).toBeInTheDocument();
    expect(path).toBe("/muhurat-finder");
    await back();
    expect(path).toBe("/blog");
  });

  it("Namank Jyotish (name report)", async () => {
    await start("/name-destiny-report");
    await screen.findByLabelText(/Date of Birth/i, {}, { timeout: 5000 });
    fireEvent.change(document.getElementById("nd-first")!, { target: { value: "Asha" } });
    fireEvent.change(document.getElementById("nd-dob")!, { target: { value: "1990-07-14" } });
    fireEvent.submit(document.getElementById("nd-first")!.closest("form")!);
    await screen.findByTestId("nd-results", {}, { timeout: 5000 });
    await back();
    expect(path).toBe("/name-destiny-report");
    expect(screen.queryByTestId("nd-results")).toBeNull();
    expect(document.getElementById("nd-first")).toHaveValue("Asha");
    await back();
    expect(path).toBe("/blog");
  }, 30000);

  it("Ratna Jyotish: result -> filled form -> previous page", async () => {
    await start("/ratna-jyotish");
    await screen.findByRole("button", { name: "FIND MY GEMSTONE" }, { timeout: 5000 });
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Rahul Sharma" } });
    fireEvent.change(screen.getByLabelText("Gender"), { target: { value: "Male" } });
    type(/Date of birth/, "1990-07-14");
    fireEvent.click(screen.getByLabelText("I don't know my exact birth time"));
    await press("Pick Delhi");
    await press("FIND MY GEMSTONE");
    await screen.findByRole("button", { name: "Calculate Again" }, { timeout: 8000 });
    expect(path).toBe("/ratna-jyotish/result");
    // "Back to Birth Details" steps back to the form entry, so the form is not in history twice.
    fireEvent.click(screen.getByRole("link", { name: "Back to Birth Details" }));
    await settle();
    expect(path).toBe("/ratna-jyotish");
    expect(await screen.findByLabelText("Full name", {}, { timeout: 5000 })).toHaveValue("Rahul Sharma");
    await back();
    expect(path).toBe("/blog");
  }, 30000);
});
