import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import About from "../About";

const renderAbout = () =>
  render(
    <MemoryRouter>
      <About />
    </MemoryRouter>,
  );

describe("About page", () => {
  it("has one h1 and the short brand sections, in order", () => {
    renderAbout();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Why MyBhagya exists",
      "What guides every reading",
      "What you can expect from us",
      "Begin with your own chart",
    ]);
  });

  it("has no services list and no shop link", () => {
    const { container } = renderAbout();
    expect(screen.queryByText(/What MyBhagya offers/i)).toBeNull();
    expect(container.querySelector('a[href^="/shop"]')).toBeNull();
  });

  it("makes no guaranteed or fear-based claims and invents no credentials", () => {
    const { container } = renderAbout();
    const text = container.textContent ?? "";
    for (const banned of [/unlock your destiny/i, /guarantee[sd]? (results|success)/i, /\d+\+? (users|customers|astrologers)/i, /award/i, /founded in/i, /testimonial/i]) {
      expect(text).not.toMatch(banned);
    }
  });

  it("closing call to action links to the Kundli and contact pages", () => {
    renderAbout();
    const cta = screen.getByRole("region", { name: "Begin with your own chart" });
    expect(within(cta).getByRole("link", { name: /Create your Kundli/ })).toHaveAttribute("href", "/birth-chart");
    expect(within(cta).getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
  });
});
