import { describe, it, expect, vi, afterEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import KundaliPanels from "../KundaliPanels";
import BirthChart from "@/pages/BirthChart";
import { resultsCss } from "../results/results.css";
import { known, unknown } from "../results/__tests__/fixtures";
import { authRequest } from "@/lib/authClient";
import { MemoryRouter } from "react-router-dom";
import i18n, { setLanguage } from "@/i18n";

vi.mock("@/lib/authClient", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/authClient")>(),
  authRequest: vi.fn(),
}));
vi.mock("@/lib/authedFetch", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/authedFetch")>(),
  requireSignIn: () => true,
}));
vi.mock("@/features/ratna/LocationPicker", () => ({
  default: ({ onSelect }) => <button onClick={() => onSelect({
    name: "Delhi", latitude: 28.6, longitude: 77.2, timezone: "Asia/Kolkata",
  })}>Select Delhi</button>,
}));
vi.mock("@/features/profile/usePrefill", () => ({ usePrefill: () => ({ saveNew: vi.fn() }) }));
vi.mock("@/features/guru/AskDivyaSection", () => ({ default: () => null }));
vi.mock("@/components/BirthChartEducation", () => ({ default: () => null }));

afterEach(async () => {
  vi.mocked(authRequest).mockReset();
  await setLanguage("en");
});

describe("Janma Kundali panels", () => {
  it("shows the Vedic Rashis, Nakshatra, Lagna, grahas, dasha and Panchang from the calculation", () => {
    render(<KundaliPanels k={known} />);
    expect(screen.getByTestId("surya-rashi")).toHaveTextContent("Pisces (Meena Rashi · मीन)");
    expect(screen.getByTestId("chandra-rashi")).toHaveTextContent("Cancer (Karka Rashi · कर्क)");
    expect(screen.getByTestId("janma-nakshatra")).toHaveTextContent("Ashlesha, pada 2");
    expect(screen.getByTestId("lagna")).toHaveTextContent("Gemini (Mithuna Rashi · मिथुन)");
    const p = screen.getByTestId("kundali-panchang");
    expect(within(p).getByText("2082")).toBeInTheDocument();
    expect(within(p).getByText(/Navami/)).toBeInTheDocument();
    expect(screen.getByTestId("kundali-planets")).toHaveTextContent("Mercury Mahadasha");
    expect(screen.queryByTestId("kundali-panchang-uncertain")).toBeNull();
  });

  it("does not invent a Lagna, houses or a single Moon sign when the birth time is unknown", () => {
    render(<KundaliPanels k={unknown} />);
    expect(screen.getByTestId("lagna")).toHaveTextContent("Not calculated");
    expect(screen.queryByTestId("kundali-planets")).toBeNull();
    const moon = screen.getByTestId("chandra-rashi");
    expect(moon).toHaveTextContent("Cancer (Karka Rashi) or Leo (Simha Rashi)");
    expect(moon).toHaveTextContent(/birth time decides/);
    expect(screen.getByTestId("janma-nakshatra")).toHaveTextContent("Needs your exact birth time");
    expect(screen.getByTestId("kundali-panchang-uncertain")).toHaveTextContent("Moon Rashi changes");
    // the short birth-time notice replaces the old "How this was calculated / Limits" sections; the safeguards themselves are unchanged
    expect(screen.getByTestId("kundali-time-notice")).toHaveTextContent(/did not enter a birth time/);
    for (const id of ["kundali-basis", "kundali-stable"]) expect(screen.queryByTestId(id)).toBeNull();
    expect(screen.queryByText(/Grahas that stay in one Rashi/)).toBeNull();
    expect(screen.queryByText(/How this was calculated|Limits of this reading|Terms explained/)).toBeNull();
  });
});

describe("Janma Kundali page source", () => {
  const src = readFileSync(join(__dirname, "..", "..", "..", "pages", "BirthChart.tsx"), "utf8");

  it("has no white or near-white text in the results CSS", () => {
    expect(resultsCss).not.toMatch(/rgba\(255,\s?255,\s?255/);
    expect(resultsCss.toLowerCase()).not.toContain("#f8f8f8");
  });

  it("calls the Vedic backend instead of the Western date lookup", () => {
    const generate = src.slice(src.lastIndexOf("const generate=useCallback"), src.lastIndexOf("return(\n    <div className=\"bc-app\">"));
    expect(generate).toContain("kundaliApi.calculate");
    expect(generate).not.toContain("getZodiac(");
    expect(generate).toContain("timezone");
  });
});

describe("Birth chart calculation method", () => {
  // "icrc" and "sweph" are the same Lahiri calculation in the merged engine, so the form offers no choice between them
  // (the API still accepts the parameter), and the result shows ONE statement whichever value the server echoes.
  it.each([
    ["en", "icrc"], ["en", "sweph"], ["hi", "icrc"], ["hi", "sweph"],
  ] as const)("offers no ayanamsa choice, submits the default, and describes one calculation in %s (server echoed %s)", async (locale, mode) => {
    await setLanguage(locale);
    vi.mocked(authRequest).mockResolvedValue({ ...known, method: { ...known.method, ayanamsaMode: mode } });
    const { container } = render(<MemoryRouter><BirthChart /></MemoryRouter>);
    expect(container.querySelector('input[name="bc-ayanamsa"]')).toBeNull();
    expect(screen.queryByText(/SWEph/)).toBeNull();
    for (const [id, value] of [["first", "Asha"], ["day", "6"], ["month", "4"], ["year", "2000"]]) {
      fireEvent.change(container.querySelector(`#bc-${id}`)!, { target: { value } });
    }
    fireEvent.click(screen.getByRole("button", { name: "Select Delhi" }));
    fireEvent.click(screen.getByRole("button", { name: i18n.t("birthChart.form.submit") }));
    expect(authRequest).toHaveBeenCalledWith("/gemstone-calculator/kundali", {
      method: "POST", body: expect.objectContaining({ ayanamsa: "icrc" }),
    });
    const line = i18n.t("birthChart.calculation.method");
    expect(await screen.findByText(line)).toBeInTheDocument();
    expect(line).not.toMatch(/alternative|slightly different|वैकल्पिक/i);
  });
});
