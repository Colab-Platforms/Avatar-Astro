import { describe, test, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import KundaliResults from "../KundaliResults";
import { known, unknown, place } from "./fixtures";

vi.mock("@/features/guru/AskDivyaSection", () => ({
  default: () => <div data-testid="ask-divya-mock" />,
}));

describe("KundaliResults", () => {
  test("renders all zones in order for a known-time chart", () => {
    const onReset = vi.fn();
    render(
      <MemoryRouter>
        <KundaliResults
          data={{ name: "Asha", zodiac: "Leo", lifePath: 7, dob: "2000-08-15", time: "12:30 PM", place, kundali: known }}
          onReset={onReset}
        />
      </MemoryRouter>,
    );

    const root = screen.getByTestId("bc-results");
    const html = root.innerHTML;

    // New order: charts first, then graha->house breakdown, then chart-in-short,
    // then the profile zone, then technical details, then "Go deeper".
    const at = (sel: string) => html.indexOf(sel);
    expect(at('data-testid="chart-d1"')).toBeGreaterThan(-1);
    expect(at('data-testid="chart-d1"')).toBeLessThan(at('data-testid="graha-effects"'));
    expect(at('data-testid="graha-effects"')).toBeLessThan(at('data-testid="kundali-summary"'));
    expect(at('data-testid="kundali-summary"')).toBeLessThan(at('data-testid="growth-guide"'));
    expect(at('data-testid="growth-guide"')).toBeLessThan(at('data-testid="zone-technical"'));
    expect(at('data-testid="zone-technical"')).toBeLessThan(at('data-testid="zone-deeper"'));
    expect(screen.getByTestId("lp-working")).toBeInTheDocument();
    expect(screen.getByTestId("ask-divya-mock")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /New Profile|Start Over/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  test("unknown-time chart still renders without crashing", () => {
    render(
      <MemoryRouter>
        <KundaliResults
          data={{ name: "Asha", zodiac: "Leo", lifePath: 7, dob: "2000-08-15", time: "", place, kundali: unknown }}
          onReset={() => {}}
        />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("lagna")).toHaveTextContent("Not calculated");
    expect(screen.getByTestId("bc-results")).toBeInTheDocument();
    expect(screen.getByTestId("lp-working")).toBeInTheDocument();
  });
});
