import { describe, it, expect } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { BirthChartDiagram, D1Chart, D9Chart } from "../BirthChartDiagram";
import { drishtiOf, signDignity } from "../grahaInfo";
import type { HouseInfo, KundaliResult } from "../types";

// A full chart worked out by hand: Lagna Aries, whole-sign houses, all nine grahas. The same placements are fed to the
// backend's buildHouseInfo in the regression check, and these `aspectedBy` lists are exactly what it returns.
//   Sun Leo h5 · Moon Taurus h2 · Mars Capricorn h10 · Mercury Virgo h6 · Jupiter Cancer h4 · Venus Libra h7
//   Saturn Aquarius h11 · Rahu Gemini h3 · Ketu Sagittarius h9
const grahas = [
  { planet: "Sun", sign: "Leo", house: 5 }, { planet: "Moon", sign: "Taurus", house: 2 }, { planet: "Mars", sign: "Capricorn", house: 10 },
  { planet: "Mercury", sign: "Virgo", house: 6 }, { planet: "Jupiter", sign: "Cancer", house: 4 }, { planet: "Venus", sign: "Libra", house: 7 },
  { planet: "Saturn", sign: "Aquarius", house: 11 }, { planet: "Rahu", sign: "Gemini", house: 3 }, { planet: "Ketu", sign: "Sagittarius", house: 9 },
];
const RASHI_NAME: Record<string, string> = { Aries: "Mesha", Taurus: "Vrishabha", Gemini: "Mithuna", Cancer: "Karka", Leo: "Simha", Virgo: "Kanya", Libra: "Tula", Scorpio: "Vrishchika", Sagittarius: "Dhanu", Capricorn: "Makara", Aquarius: "Kumbha", Pisces: "Meena" };
const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const LORD: Record<string, string> = { Aries: "Mars", Taurus: "Venus", Gemini: "Mercury", Cancer: "Moon", Leo: "Sun", Virgo: "Mercury", Libra: "Venus", Scorpio: "Mars", Sagittarius: "Jupiter", Capricorn: "Saturn", Aquarius: "Saturn", Pisces: "Jupiter" };
const ASPECTED: Record<number, { planet: string; fromHouse: number; aspect: number }[]> = {
  1: [{ planet: "Mars", fromHouse: 10, aspect: 4 }, { planet: "Venus", fromHouse: 7, aspect: 7 }, { planet: "Saturn", fromHouse: 11, aspect: 3 }],
  4: [{ planet: "Mars", fromHouse: 10, aspect: 7 }],
  5: [{ planet: "Mars", fromHouse: 10, aspect: 8 }, { planet: "Saturn", fromHouse: 11, aspect: 7 }],
  8: [{ planet: "Moon", fromHouse: 2, aspect: 7 }, { planet: "Jupiter", fromHouse: 4, aspect: 5 }, { planet: "Saturn", fromHouse: 11, aspect: 10 }],
  10: [{ planet: "Jupiter", fromHouse: 4, aspect: 7 }],
  11: [{ planet: "Sun", fromHouse: 5, aspect: 7 }],
  12: [{ planet: "Mercury", fromHouse: 6, aspect: 7 }, { planet: "Jupiter", fromHouse: 4, aspect: 9 }],
};
const houses: HouseInfo[] = SIGNS.map((sign, i) => {
  const lord = LORD[sign];
  const at = grahas.find((g) => g.planet === lord)!;
  return { house: i + 1, sign, lord, lordPlacement: { house: at.house, sign: at.sign }, planets: grahas.filter((g) => g.house === i + 1).map((g) => g.planet), aspectedBy: ASPECTED[i + 1] ?? [] };
});

const chart = (extra: Partial<Parameters<typeof BirthChartDiagram>[0]> = {}) =>
  render(<div><button>outside</button><BirthChartDiagram title="Rashi chart (D1)" lagnaSign="Aries" grahas={grahas} houses={houses} {...extra} /></div>);
const planetBtn = (c: HTMLElement, p: string) => c.querySelector(`g[role='button'][data-planet="${p}"]`) as SVGGElement;
const houseBtn = (c: HTMLElement, n: number) => c.querySelector(`polygon[role='button'][data-house="${n}"]`) as SVGPolygonElement;

describe("grahaInfo", () => {
  it("reads one planet's aspects back from the server's house data, in counting order", () => {
    const mars = drishtiOf("Mars", 10, houses)!;
    expect(mars.targets.map((t) => [t.aspect, t.house])).toEqual([[4, 1], [7, 4], [8, 5]]);
    expect(mars.targets.find((t) => t.house === 4)!.planets).toEqual(["Jupiter"]);
    expect(mars.targets.find((t) => t.house === 4)!.mutual).toEqual(["Jupiter"]); // Jupiter in 4 aspects house 10 back
    expect(mars.targets.find((t) => t.house === 5)!.mutual).toEqual([]); // the Sun aspects 11, not 10
    expect(drishtiOf("Saturn", 11, houses)!.targets.map((t) => [t.aspect, t.house])).toEqual([[3, 1], [7, 5], [10, 8]]);
    expect(drishtiOf("Jupiter", 4, houses)!.targets.map((t) => [t.aspect, t.house])).toEqual([[5, 8], [7, 10], [9, 12]]);
  });

  it("gives Rahu and Ketu no aspects (the server's convention) and returns null when there is no house data", () => {
    expect(drishtiOf("Rahu", 3, houses)!.targets).toEqual([]);
    expect(drishtiOf("Ketu", 9, houses)!.targets).toEqual([]);
    expect(drishtiOf("Mars", 10, null)).toBeNull();
    expect(drishtiOf("Mars", 10, houses.slice(0, 5))).toBeNull();
  });

  it("knows the classical sign dignities", () => {
    expect(signDignity("Jupiter", "Cancer")).toBe("exalted");
    expect(signDignity("Mercury", "Virgo")).toBe("exalted"); // exaltation wins over own sign
    expect(signDignity("Saturn", "Aries")).toBe("debilitated");
    expect(signDignity("Venus", "Libra")).toBe("own");
    expect(signDignity("Sun", "Gemini")).toBeNull();
    expect(signDignity("Rahu", "Taurus")).toBeNull();
  });
});

describe("planet tooltips", () => {
  const EXPECT: Record<string, { name: string; english: string; symbol: string; deva: string }> = {
    Sun: { name: "Surya", english: "Sun", symbol: "☉", deva: "सूर्य" },
    Moon: { name: "Chandra", english: "Moon", symbol: "☽", deva: "चन्द्र" },
    Mars: { name: "Mangal", english: "Mars", symbol: "♂", deva: "मंगल" },
    Mercury: { name: "Budh", english: "Mercury", symbol: "☿", deva: "बुध" },
    Jupiter: { name: "Guru", english: "Jupiter", symbol: "♃", deva: "गुरु" },
    Venus: { name: "Shukra", english: "Venus", symbol: "♀", deva: "शुक्र" },
    Saturn: { name: "Shani", english: "Saturn", symbol: "♄", deva: "शनि" },
    Rahu: { name: "Rahu", english: "Rahu", symbol: "☊", deva: "राहु" },
    Ketu: { name: "Ketu", english: "Ketu", symbol: "☋", deva: "केतु" },
  };

  it.each(grahas.map((g) => [g.planet, g] as const))("%s: hover shows names, symbol, meaning and its real house and sign", (planet, g) => {
    const { container } = chart();
    fireEvent.mouseEnter(planetBtn(container, planet));
    const card = screen.getByTestId("planet-card");
    const e = EXPECT[planet];
    expect(card).toHaveAttribute("data-planet", planet);
    expect(card.textContent).toContain(e.symbol);
    expect(card.textContent).toContain(e.deva);
    expect(card.textContent).toContain(`${e.name} (${e.english})`);
    expect(card.textContent).toMatch(new RegExp(`House ${g.house} \\(`));
    expect(card.textContent).toContain(`${g.sign} (${RASHI_NAME[g.sign]} Rashi)`); // English name first, the Vedic Rashi beside it (sidereal placement)
    expect(card.textContent).toMatch(/in everyday language/i);
    expect(card.textContent).toMatch(/not a guaranteed outcome/i);
    expect(card.textContent).not.toMatch(/birthChart\./);
    expect(screen.queryByTestId("house-card")).toBeNull(); // the planet card replaces, never stacks on, a house card
  });

  it("explains the placement, including a dignity where tradition gives one", () => {
    const { container } = chart();
    fireEvent.mouseEnter(planetBtn(container, "Jupiter"));
    const card = screen.getByTestId("planet-card");
    expect(card.textContent).toMatch(/Guru brings its themes \(wisdom, growth.*\) into house 4/);
    expect(card.textContent).toMatch(/strongest sign \(exalted/);
  });

  it("tap keeps the card open (phones); the eye button there switches on that planet's aspects", () => {
    const { container } = chart();
    fireEvent.click(planetBtn(container, "Mars"));
    expect(planetBtn(container, "Mars")).toHaveAttribute("aria-pressed", "true");
    fireEvent.mouseLeave(container.querySelector("svg")!.parentElement!);
    expect(screen.getByTestId("planet-card")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("planet-show-aspects"));
    expect(screen.queryByTestId("planet-card")).toBeNull(); // closes so the highlighted chart is visible
    expect(screen.getByTestId("drishti-panel")).toHaveAttribute("data-planet", "Mars");
  });

  it("keyboard: focus shows, Enter pins, Escape and an outside tap close", () => {
    const { container } = chart();
    fireEvent.focus(planetBtn(container, "Venus"));
    expect(screen.getByTestId("planet-card")).toHaveAttribute("data-planet", "Venus");
    fireEvent.keyDown(planetBtn(container, "Venus"), { key: "Enter" });
    expect(planetBtn(container, "Venus")).toHaveAttribute("aria-pressed", "true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(planetBtn(container, "Venus")).toHaveAttribute("aria-pressed", "false"); // unpinned; still focused, so the hover card stays
    fireEvent.blur(planetBtn(container, "Venus"));
    expect(screen.queryByTestId("planet-card")).toBeNull();
    fireEvent.click(planetBtn(container, "Venus"));
    fireEvent.pointerDown(screen.getByText("outside"));
    expect(screen.queryByTestId("planet-card")).toBeNull();
  });

  it("without house data the card still explains the planet but offers no aspects", () => {
    const { container } = chart({ houses: null });
    fireEvent.click(planetBtn(container, "Mars"));
    expect(screen.getByTestId("planet-card").textContent).toMatch(/House 10/);
    expect(screen.queryByTestId("planet-show-aspects")).toBeNull();
    expect(screen.queryByTestId("drishti-controls")).toBeNull();
  });
});

describe("graha drishti (eye)", () => {
  it("has one eye per planet in the chart", () => {
    const { container } = chart();
    expect(container.querySelectorAll("[data-eye]")).toHaveLength(9);
  });

  it("highlights exactly the target houses from the server data, and marks the source house", () => {
    const { container } = chart();
    fireEvent.click(container.querySelector("[data-eye='Mars']")!);
    const targets = Array.from(container.querySelectorAll("polygon[data-drishti='target']")).map((p) => Number(p.getAttribute("data-drishti-house")));
    expect(targets.sort((a, b) => a - b)).toEqual([1, 4, 5]);
    expect(container.querySelector("polygon[data-drishti='source']")).toHaveAttribute("data-drishti-house", "10");
    expect(container.querySelectorAll("line[data-drishti-line]")).toHaveLength(3);
    expect(container.querySelector("[data-eye='Mars']")).toHaveAttribute("aria-pressed", "true");
  });

  it("separates house aspects from planet aspects and notes mutual aspects", () => {
    const { container } = chart();
    fireEvent.click(container.querySelector("[data-eye='Mars']")!);
    const panel = screen.getByTestId("drishti-panel");
    expect(panel.textContent).toMatch(/Mangal \(Mars\) sits in house 10 and looks at/);
    const h1 = within(panel).getByText(/House 1 –/).closest("li")!;
    expect(h1.textContent).toMatch(/Special 4th-house aspect/);
    expect(h1.textContent).toMatch(/house aspect only/);
    const h4 = panel.querySelector("[data-drishti-target='4']")!;
    expect(h4.textContent).toMatch(/7th-house aspect/);
    expect(h4.textContent).toMatch(/Planet aspect: it also directly influences Guru \(Jupiter\)/);
    expect(h4.textContent).toMatch(/mutual aspect/);
    const h5 = panel.querySelector("[data-drishti-target='5']")!;
    expect(h5.textContent).toMatch(/Surya \(Sun\)/);
    expect(h5.textContent).not.toMatch(/mutual/);
  });

  it("Rahu and Ketu: no aspects, said plainly, nothing highlighted", () => {
    const { container } = chart();
    for (const p of ["Rahu", "Ketu"]) {
      fireEvent.click(container.querySelector(`[data-eye='${p}']`)!);
      expect(screen.getByTestId("drishti-none").textContent).toMatch(/casts no aspects/);
      expect(container.querySelectorAll("polygon[data-drishti='target']")).toHaveLength(0);
    }
  });

  it("tapping the eye again, or Hide, clears the highlight", () => {
    const { container } = chart();
    fireEvent.click(container.querySelector("[data-eye='Saturn']")!);
    expect(container.querySelectorAll("polygon[data-drishti='target']")).toHaveLength(3);
    fireEvent.click(container.querySelector("[data-eye='Saturn']")!);
    expect(screen.queryByTestId("drishti-panel")).toBeNull();
    fireEvent.click(container.querySelector("[data-eye='Saturn']")!);
    fireEvent.click(screen.getByRole("button", { name: /hide aspects/i }));
    expect(container.querySelectorAll("polygon[data-drishti]")).toHaveLength(0);
  });

  it("house cards still work while aspects are shown (the overlay never takes the pointer)", () => {
    const { container } = chart();
    fireEvent.click(container.querySelector("[data-eye='Jupiter']")!);
    container.querySelectorAll("polygon[data-drishti]").forEach((p) => expect(p).toHaveAttribute("pointer-events", "none"));
    fireEvent.mouseEnter(houseBtn(container, 8));
    expect(screen.getByTestId("house-card")).toHaveAttribute("data-house", "8");
  });
});

describe("all 12 houses in D1 and D9", () => {
  const rashi = (sign: string) => ({ sign, name: sign, hindi: sign });
  const k = {
    lagna: { rashi: rashi("Aries"), degreeInSign: 1, nakshatra: { name: "Ashwini", pada: 1, lord: "Ketu" } },
    planets: grahas.map((g) => ({ planet: g.planet, rashi: rashi(g.sign), degreeInSign: 10, house: g.house, nakshatra: "Ashwini", pada: 1 })),
    navamsa: { lagna: rashi("Aries"), planets: grahas.map((g) => ({ planet: g.planet, rashi: rashi(g.sign), house: g.house })) },
    houses: { d1: houses, d9: houses },
  } as unknown as KundaliResult;

  it.each([["D1", D1Chart], ["D9", D9Chart]] as const)("%s: every house opens its own card, and every planet its own", (_, Chart) => {
    const { container } = render(<Chart k={k} />);
    for (let n = 1; n <= 12; n++) {
      fireEvent.mouseEnter(houseBtn(container, n));
      const card = screen.getByTestId("house-card");
      expect(card).toHaveAttribute("data-house", String(n));
      expect(card.textContent).not.toMatch(/birthChart\./);
    }
    for (const g of grahas) {
      fireEvent.mouseEnter(planetBtn(container, g.planet));
      expect(screen.getByTestId("planet-card")).toHaveAttribute("data-planet", g.planet);
    }
  });
});
