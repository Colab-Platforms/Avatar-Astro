import { test } from "node:test";
import assert from "node:assert/strict";
import { claimsPlanets, luckyFor } from "../horoscopeChecks.js";

test("a reading that claims planetary movement is detected; plain guidance is not", () => {
  assert.ok(claimsPlanets({ overview: "Saturn tests your patience" }));
  assert.ok(claimsPlanets({ career: "Mercury is retrograde" }));
  assert.ok(!claimsPlanets({ overview: "A steady day. Take a short walk.", lucky: { color: "Red" } }));
});

test("lucky values are stable for a sign and period", () => {
  assert.deepEqual(luckyFor("leo", "2026-12-04"), luckyFor("leo", "2026-12-04"));
  assert.match(luckyFor("leo", "2026-12-04").number, /^[1-9]$/);
});
