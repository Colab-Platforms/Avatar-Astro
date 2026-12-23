import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import TarotCardBack from "../TarotCardBack";

describe("TarotCardBack", () => {
  it("is a drawn, symmetrical celestial design that fills the card (never a plain colour)", () => {
    const { container } = render(<div className="relative"><TarotCardBack /></div>);
    const svg = screen.getByTestId("card-back-drawn");
    expect(svg.tagName.toLowerCase()).toBe("svg");
    expect(svg.getAttribute("class")).toMatch(/absolute inset-0 h-full w-full/);
    expect(svg.querySelectorAll("rect").length).toBeGreaterThanOrEqual(5); // background, texture, border layers and title cartouche
    expect(svg.querySelectorAll("circle").length).toBeGreaterThan(30);      // mandala rings, sun, moon phases, stars, corner studs
    expect(svg.querySelectorAll("path").length).toBeGreaterThan(50);        // petals, crescents, constellations, corner flourishes
    expect(svg.innerHTML).toMatch(/#C9A24B/i);                              // champagne gold
    expect(svg.innerHTML).toMatch(/#42142A|#6A2233|#220913/i);              // deep wine field
    expect(container.querySelectorAll("img")).toHaveLength(0);              // no bitmap and no emoji
  });

  it("adds depth: an edge vignette, a fine inner gold frame and a hover sheen", () => {
    const { container } = render(<div className="group relative"><TarotCardBack /></div>);
    const html = container.innerHTML;
    expect(html).toMatch(/radial-gradient\(ellipse_at_50%_45%/); // vignette
    expect(html).toMatch(/inset-\[3\.5%\]/);                      // inner frame
    expect(html).toMatch(/group-hover:translate-x-full/);        // sheen
    expect(html).toMatch(/motion-reduce:hidden/);                // sheen is skipped for reduced motion
  });

  it("several cards on one page do not share gradient ids", () => {
    const { container } = render(<><div className="relative"><TarotCardBack /></div><div className="relative"><TarotCardBack /></div></>);
    const ids = Array.from(container.querySelectorAll("linearGradient, radialGradient, pattern")).map((g) => g.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
