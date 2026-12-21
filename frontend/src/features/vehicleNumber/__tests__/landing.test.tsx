import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { relationBetween } from "../vehicleNumerology";

vi.mock("@/features/profile/usePrefill", () => ({ usePrefill: () => ({ profile: null, saveNew: () => undefined }) }));
vi.mock("@/features/ratna/LocationPicker", () => ({ default: () => <div /> }));
vi.mock("@/lib/authedFetch", () => ({ requireSignIn: () => true }));
vi.mock("../api", () => ({ vehicleNumberApi: { profile: vi.fn() } }));

beforeEach(() => { window.scrollTo = vi.fn(); Element.prototype.scrollIntoView = vi.fn(); });

const renderPage = async () => {
  const { default: Page } = await import("@/pages/LuckyVehicleNumber");
  return render(<MemoryRouter><Page /></MemoryRouter>);
};

describe("Lucky Vehicle Number landing page", () => {
  it("shows the seven sections in order", async () => {
    await renderPage();
    const ids = ["veh-hero-h", "veh-why-h", "veh-nums-h", "veh-cta-h", "veh-compat-h", "veh-faq-h"];
    const nodes = ids.map((id) => document.getElementById(id)!);
    nodes.forEach((n) => expect(n).not.toBeNull());
    nodes.slice(1).forEach((n, i) => expect(nodes[i].compareDocumentPosition(n) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Your Vehicle. Your Lucky Number.");
    expect(screen.getByRole("heading", { name: "Why Your Vehicle Number Matters" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ready to Find Your Lucky Vehicle Number?" })).toBeInTheDocument();
  });

  it("has no inline calculator section; both call-to-action buttons open the calculator dialog", async () => {
    await renderPage();
    expect(document.getElementById("veh-calc-h")).toBeNull();
    const dialog = screen.getByRole("dialog", { hidden: true });
    expect(dialog.parentElement).toHaveClass("hidden");
    fireEvent.click(screen.getByRole("button", { name: "Find My Lucky Number" }));
    expect(dialog.parentElement).not.toHaveClass("hidden");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(dialog.parentElement).toHaveClass("hidden");
    fireEvent.click(screen.getAllByRole("button", { name: "Calculate My Lucky Number" }).find((b) => !dialog.contains(b))!);
    expect(dialog.parentElement).not.toHaveClass("hidden");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(dialog.parentElement).toHaveClass("hidden");
  });

  it("keeps every calculator field in the two groups", async () => {
    await renderPage();
    const form = document.getElementById("vehicle-form")!;
    expect(screen.getByRole("dialog", { hidden: true })).toContainElement(form);
    expect(within(form).getByText("Your Details")).toBeInTheDocument();
    expect(within(form).getByText("Your Vehicle Preferences")).toBeInTheDocument();
    for (const l of [/Full name/, /Date of Birth/, /Exact Time of Birth/, /Place of Birth/, /Vehicle type/, /What would you like to do/, /Preferred number/, /Preferred range/, /Which digits should be evaluated/]) {
      expect(within(form).getByText(l)).toBeInTheDocument();
    }
    expect(within(form).getByRole("button", { name: "Calculate My Lucky Number" })).toBeInTheDocument();
  });

  it("explains the numbers 1 to 9 with their planets", async () => {
    await renderPage();
    const list = document.getElementById("veh-nums-h")!.closest("section")!.querySelector("ol")!;
    expect(list.querySelectorAll("li")).toHaveLength(9);
    expect(within(list).getByText(/Sun/)).toBeInTheDocument();
    expect(within(list).getByText(/Ketu/)).toBeInTheDocument();
  });

  it("the compatibility guide is drawn from the existing friendship rule", async () => {
    await renderPage();
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(10); // header + 9
    // number 1 (Sun) vs 5 (Mercury) is neutral by the existing rule, and the table must agree
    expect(relationBetween(1, 5).relation).toBe("neutral");
    const row1 = within(table).getAllByRole("row")[1];
    expect(within(row1).getAllByRole("cell")[1]).toHaveTextContent("5");
  });

  it("has the six FAQ questions as collapsed accordions", async () => {
    await renderPage();
    for (const q of [
      "How can I find my lucky vehicle number?", "Does my date of birth affect my vehicle number?", "Which number is considered favourable for a vehicle?",
      "Can I check an existing vehicle registration number?", "Can I find a lucky number for a new car or bike?", "Does vehicle type affect vehicle numerology?",
    ]) expect(screen.getByRole("button", { name: q })).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getByRole("button", { name: "Does vehicle type affect vehicle numerology?" }));
    expect(screen.getByRole("button", { name: "Does vehicle type affect vehicle numerology?" })).toHaveAttribute("aria-expanded", "true");
  });
});
