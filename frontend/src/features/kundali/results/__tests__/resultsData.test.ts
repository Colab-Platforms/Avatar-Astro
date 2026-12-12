import { test, expect } from "vitest";
import { lifePathWorking, getInsightText, getLP } from "../resultsData";

test("lifePathWorking shows the digit-sum steps", () => {
  expect(lifePathWorking("2000-04-06")).toEqual(["2 + 0 + 0 + 0 + 0 + 4 + 0 + 6 = 12", "1 + 2 = 3"]);
});

test("getLP reduces to a single digit / master number", () => {
  expect(getLP("2000-04-06")).toBe(3);
});

test("getInsightText falls back to Leo for an unknown sign", () => {
  expect(getInsightText("career", "Nonsense", "Asha", 7)).toContain("Asha");
});
