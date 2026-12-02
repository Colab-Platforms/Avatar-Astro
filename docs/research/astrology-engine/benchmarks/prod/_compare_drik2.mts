import { computePanchang } from "../../../../../backend/src/modules/gemstone/panchang.js";
const place = { latitude: 25.3176, longitude: 82.9739, timezone: "Asia/Kolkata" }; // Varanasi
const p = computePanchang({ localDate: "1975-01-14", time: null, place, allowFuture: true });
console.log("1975-01-14 Varanasi (sunrise):");
console.log("  tithi:", p.tithi.name, "("+p.paksha+") num", p.tithi.numberInPaksha, "| nak:", p.nakshatra.name, "pada", p.nakshatra.pada);
console.log("  yoga:", p.yoga, "| karana:", p.karana, "| vara:", p.vara.name, "| masa:", p.masa.name, "| VS:", p.vikramSamvat);
console.log("  sunrise:", p.sunrise, "| sunset:", p.sunset, "| moonRashi:", p.moonRashi);
