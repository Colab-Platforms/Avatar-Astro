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

    // Zone A chart appears before Zone B "Your Profile", which appears before Zone C "Go deeper"
    expect(html.indexOf('data-testid="kundali-panels"')).toBeLessThan(html.indexOf("Your Profile"));
    expect(html.indexOf("Your Profile")).toBeLessThan(html.indexOf('data-testid="growth-guide"'));
    expect(html.indexOf('data-testid="growth-guide"')).toBeLessThan(html.indexOf("Go deeper"));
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
