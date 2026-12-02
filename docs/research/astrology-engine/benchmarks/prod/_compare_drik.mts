import { computePanchang } from "../../../../../backend/src/modules/gemstone/panchang.js";
import { computeBirthChart } from "../../../../../backend/src/modules/gemstone/chart.engine.js";
import { nakshatraOf } from "../../../../../backend/src/modules/gemstone/analysis.js";
// Fixed public comparison date: 2024-01-15, New Delhi (lat 28.6139, lon 77.2090, Asia/Kolkata).
const place = { latitude: 28.6139, longitude: 77.2090, timezone: "Asia/Kolkata" };
const p = computePanchang({ localDate: "2024-01-15", time: null, place, allowFuture: true });
console.log("DATE 2024-01-15 New Delhi (reckoned at sunrise):");
console.log("  tithi:", p.tithi.name, "("+p.paksha+")", "num", p.tithi.numberInPaksha);
console.log("  nakshatra:", p.nakshatra.name, "pada", p.nakshatra.pada);
console.log("  yoga:", p.yoga, "| karana:", p.karana);
console.log("  vara:", p.vara.name, "| masa:", p.masa.name, (p.masa.adhika?"(adhika)":""), "| VS:", p.vikramSamvat);
console.log("  sunrise:", p.sunrise, "| sunset:", p.sunset);
console.log("  moonRashi:", p.moonRashi);
// noon chart for Sun/Moon sidereal sign
const c = computeBirthChart(new Date("2024-01-15T06:30:00Z"), place.latitude, place.longitude);
console.log("  Sun sidereal:", c.planets.Sun.sign, c.planets.Sun.degreeInSign.toFixed(2));
console.log("  Moon sidereal:", c.planets.Moon.sign, c.planets.Moon.degreeInSign.toFixed(2), nakshatraOf(c.planets.Moon.longitude).name);
