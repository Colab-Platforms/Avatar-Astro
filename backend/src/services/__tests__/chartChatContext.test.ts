import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { buildChartChatContext } from "../chartChatContext.js";
import { ValidationError } from "../../modules/gemstone/gemstone.service.js";

const DELHI = { name: "New Delhi", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata" };
// India, 15 Aug 1947 00:00 IST: the widely published chart used by the engine tests (Lagna Taurus, Sun and Moon in Cancer).
const INDIA = { fullName: "Test", gender: "Female", dateOfBirth: "1947-08-15", timeOfBirth: "00:00", timeUnknown: false, place: DELHI };
const NOW = new Date("2026-12-10T06:00:00Z");

describe("chart chat context is a calculated Vedic chart", () => {
  const { context, kundali } = buildChartChatContext(INDIA, "How is my career?", NOW);
  test("Lagna, Moon and Sun Rashis come from the engine (sidereal), under their Vedic names", () => {
    assert.match(context, /Janma Rashi \(Chandra Rashi, the Moon sign\): Karka/);
    assert.match(context, /Surya Rashi \(the Sun's sign\): Karka/);
    assert.match(context, /Lagna \(ascendant\): Vrishabha/);
    assert.equal(kundali.lagna?.rashi.name, "Vrishabha");
  });
  test("includes grahas with houses, the Dasha with its third level, and the Panchang", () => {
    assert.match(context, /Grahas \(sign, degree, house from the Lagna, Nakshatra\):/);
    for (const g of ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"]) assert.match(context, new RegExp(`- ${g}: `));
    assert.match(context, /Pratyantar [A-Z][a-z]+ \(\d{4}-\d{2}-\d{2} to \d{4}-\d{2}-\d{2}\)/);
    assert.match(context, /Panchang at birth: tithi /);
  });
  test("states the method, tells the model to use only these facts, and carries no Western wording", () => {
    assert.match(context, /Vedic \(sidereal\), Lahiri ayanamsa 2\d\.\d\d°/);
    assert.match(context, /ONLY astrological facts you may use/);
    assert.match(context, /How is my career\?/);
    assert.doesNotMatch(context.replace(/do not use Western sun-sign astrology/i, ""), /western|tropical|rising sign|\b(Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces)\b/i);
  });
});

describe("client-supplied sign names are never used", () => {
  test("extra fields such as sign / moon / rising are ignored: the chart is calculated", () => {
    const { context } = buildChartChatContext({ ...INDIA, sign: "Aries", moon: "Leo", rising: "Virgo" }, "q", NOW);
    assert.doesNotMatch(context, /Aries|Leo|Virgo/);
    assert.match(context, /Karka/);
  });
  test("the old shape (only sign names, no birth details) is refused", () => {
    assert.throws(() => buildChartChatContext({ sign: "Aries", moon: "Leo", rising: "Virgo" }, "q", NOW));
  });
  test("a missing birthplace is a validation error the controller turns into HTTP 400", () => {
    assert.throws(() => buildChartChatContext({ ...INDIA, place: undefined }, "q", NOW), ValidationError);
  });
});

describe("unknown birth time", () => {
  test("no Lagna or house is invented, and an uncertain Moon is reported as uncertain", () => {
    const { context } = buildChartChatContext({ ...INDIA, timeOfBirth: "", timeUnknown: true, dateOfBirth: "2000-01-01" }, "q", NOW);
    assert.match(context, /Lagna: not calculated \(no exact birth time\)/);
    assert.doesNotMatch(context, /Grahas \(sign/);
    assert.doesNotMatch(context, /Janma Rashi[^\n]* at \d/); // no degree without a time
    assert.match(context, /Janma Rashi \(Chandra Rashi, the Moon sign\): (Tula|uncertain without an exact birth time)/);
  });
});
