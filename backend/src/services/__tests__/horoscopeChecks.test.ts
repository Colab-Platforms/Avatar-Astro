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

// ---- Stacked validators: (1) the Vedic facts validator (modules/gochar/validate.ts), then (2) these checks. Both must pass.
import { uncalculatedAstronomyClaims } from "../horoscopeChecks.js";
import { composeVerifiedReading, UnverifiedReadingError } from "../../modules/gochar/vedicReading.js";
import { buildFacts } from "../../modules/gochar/facts.js";
import { RASHIS } from "../../modules/gochar/rashi.js";

const facts = buildFacts(RASHIS[0], "daily", "2026-12-11", "2026-12-11");
const GOOD = { overview: "Today brings a steady mood and clear focus.", career: "Work moves at an even pace.", love: "Warmth and patience help.", health: "Keep a regular routine.", mood: "Calm and balanced.", opportunities: "Small chances appear.", mindful: "Avoid rushing decisions.", guidance: "Take one calm step." };
const parse = (raw: unknown) => (raw && typeof raw === "object" ? (raw as typeof GOOD) : null);

test("Vinayak's claimsPlanets would reject a valid Vedic reading; the Vedic-aware check does not (no contradictory rule)", () => {
  const vedic = { ...GOOD, overview: "Saturn is moving through your Rashi's friendly house today, so steady effort pays." };
  assert.ok(claimsPlanets(vedic), "the no-calculation check flags any graha name");
  assert.deepEqual(uncalculatedAstronomyClaims(vedic, facts), []);
});

test("uncalculatedAstronomyClaims flags only what the facts cannot support", () => {
  assert.ok(uncalculatedAstronomyClaims({ overview: "A solar eclipse shapes the day." }, facts).length);
  assert.ok(uncalculatedAstronomyClaims({ overview: "Pluto stirs old patterns." }, facts).length);
  assert.ok(uncalculatedAstronomyClaims({ overview: "The new moon opens a fresh start." }, { panchang: { tithi: "Dashami", paksha: "Shukla", moonNakshatra: "Rohini", moonPada: 1 } }).length);
  assert.deepEqual(uncalculatedAstronomyClaims({ overview: "The full moon brings calm." }, { panchang: { tithi: "Purnima", paksha: "Shukla", moonNakshatra: "Rohini", moonPada: 1 } }), []);
  assert.deepEqual(uncalculatedAstronomyClaims({ overview: "Mars and Mercury favour action.", lucky: { color: "Red" } }, facts), []);
});

test("both validators run, the facts validator first, and BOTH must pass", async () => {
  const order: string[] = [];
  const replies = [
    JSON.stringify({ ...GOOD, overview: "Your Dasha shapes the day." }), // fails the FACTS validator (mentions a Dasha)
    JSON.stringify({ ...GOOD, overview: "An eclipse colours the day." }), // passes the facts validator, fails the second check
    JSON.stringify(GOOD), // passes both
  ];
  const seenFeedback: string[] = [];
  let calls = 0;
  const out = await composeVerifiedReading({
    facts, attempts: 3, parse,
    callModel: async (messages) => { seenFeedback.push(messages.map((m) => m.content).join(" ")); return replies[calls++]; },
    extraChecks: (s, f) => { order.push("second"); return uncalculatedAstronomyClaims(s, f); },
  });
  assert.equal(out.attempts, 3);
  assert.deepEqual(order, ["second", "second"], "the second check ran only for the two readings the facts validator had accepted (never for the first)");
  assert.match(seenFeedback[1], /Dasha/i, "the facts validator's complaint is fed back");
  assert.match(seenFeedback[2], /eclipse/i, "the second check's complaint is fed back");
});

test("a reading that fails the second check on every attempt is rejected, never returned", async () => {
  await assert.rejects(
    composeVerifiedReading({ facts, attempts: 2, parse, callModel: async () => JSON.stringify({ ...GOOD, mood: "The eclipse unsettles you." }), extraChecks: uncalculatedAstronomyClaims }),
    UnverifiedReadingError,
  );
});
