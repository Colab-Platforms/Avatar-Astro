import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_PRICE_PAISE, MIN_PRICE_PAISE, paiseToRupees, parseRupeesToPaise } from "../money.js";

test("rupee text becomes exact paise", () => {
  const cases: [string, number][] = [
    ["499", 49900], ["499.5", 49950], ["499.50", 49950], ["699", 69900], ["1", 100], ["0499", 49900],
    [" ₹1,499 ", 149900], ["₹ 499", 49900], ["1,00,000", 10_000_000], ["100,000", 10_000_000], ["12,345.67", 1234567],
  ];
  for (const [text, paise] of cases) assert.deepEqual(parseRupeesToPaise(text), { ok: true, paise }, text);
});

test("anything unclear or out of range is refused, never guessed", () => {
  const bad: unknown[] = ["0", "0.99", "-1", "1e3", "499.999", "", "   ", "abc", "1.2.3", "499.", ".50", "100000.01", "4,99", "1,4999", "499 500", "٤٩٩", "₹", "9".repeat(40), 499, null, undefined, {}, ["499"]];
  for (const v of bad) {
    const r = parseRupeesToPaise(v);
    assert.equal(r.ok, false, String(v));
    assert.ok(!r.ok && r.error.length > 5, String(v));
  }
});

test("every paise value survives the round trip", () => {
  for (let p = MIN_PRICE_PAISE; p <= 200_000; p++) assert.deepEqual(parseRupeesToPaise(paiseToRupees(p)), { ok: true, paise: p });
  assert.deepEqual(parseRupeesToPaise(paiseToRupees(MAX_PRICE_PAISE)), { ok: true, paise: MAX_PRICE_PAISE });
  assert.equal(paiseToRupees(49900), "499");
  assert.equal(paiseToRupees(49905), "499.05");
});
