import { test, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import GrahaEffects from "../GrahaEffects";
import type { KundaliResult } from "../../types";
import { known, unknown } from "./fixtures";

const rashi = (sign: string, name: string, hindi: string) => ({ sign, name, hindi });

// Two planets, no `houses` data → drishtiOf returns null, so no aspect chips should render.
const twoPlanets: KundaliResult = {
  ...known,
  planets: [
    { planet: "Sun", rashi: rashi("Pisces", "Meena", "मीन"), degreeInSign: 22.5, house: 11, nakshatra: "Revati", pada: 1 },
    { planet: "Saturn", rashi: rashi("Libra", "Tula", "तुला"), degreeInSign: 10, house: 5, nakshatra: "Swati", pada: 1 },
  ],
};

test("lists one row per calculated planet", () => {
  const { container } = render(<GrahaEffects k={twoPlanets} />);
  expect(screen.getByTestId("graha-effects")).toBeInTheDocument();
  expect(container.querySelectorAll("[data-planet]")).toHaveLength(2);
});

test("shows a dignity pill for an exalted planet (Saturn in Libra)", () => {
  const { container } = render(<GrahaEffects k={twoPlanets} />);
  expect(container.querySelector('[data-planet="Saturn"] .bc-pill--exalt')).toBeTruthy();
  // Sun in Pisces has no exaltation/debilitation, so no pill in its row.
  expect(container.querySelector('[data-planet="Sun"] .bc-pill')).toBeNull();
});

test("renders a row with no aspect chips when the planet aspects no house", () => {
  const { container } = render(<GrahaEffects k={twoPlanets} />);
  expect(container.querySelector(".bc-chip")).toBeNull();
});

test("renders nothing when the chart has no calculated planets (unknown birth time)", () => {
  render(<GrahaEffects k={unknown} />);
  expect(screen.queryByTestId("graha-effects")).toBeNull();
});
