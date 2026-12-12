import type { KundaliResult } from "../../types";
import type { PanchangDetails, PlaceResult } from "@/features/ratna/types";

export const place: PlaceResult = {
  id: "new-delhi",
  name: "New Delhi",
  admin1: "Delhi",
  country: "India",
  latitude: 28.6,
  longitude: 77.2,
  timezone: "Asia/Kolkata",
  label: "New Delhi, India",
};

export const panchang: PanchangDetails = {
  convention: { id: "amanta-chaitradi", label: "Amanta months · Vikram Samvat (Chaitradi) · Lahiri sidereal", note: "" },
  basis: "birth-time",
  reckonedAtUtc: "2025-04-06T07:00:00.000Z",
  vikramSamvat: 2082,
  masa: { name: "Chaitra", hindi: "चैत्र", adhika: false },
  purnimantaMasa: { name: "Chaitra", hindi: "चैत्र", adhika: false },
  paksha: "shukla",
  tithi: {
    number: 9,
    numberInPaksha: 9,
    name: "Navami",
    hindi: "नवमी",
    startLocal: "Sat, 5 Apr 2025, 19:26",
    endLocal: "Sun, 6 Apr 2025, 19:22",
    startUtc: "",
    endUtc: "",
  },
  nakshatra: { name: "Ashlesha", pada: 2, lord: "Mercury" },
  moonRashi: "Cancer",
  yoga: "Shula",
  karana: "Taitila",
  vara: { name: "Sunday", note: null },
  sunrise: "06:00",
  sunset: "18:40",
  uncertain: false,
  uncertainties: [],
  notes: [],
};

const rashi = (sign: string, name: string, hindi: string) => ({ sign, name, hindi });

export const known: KundaliResult = {
  birth: {
    dateOfBirth: "2025-04-06",
    timeOfBirth: "12:30",
    place: "New Delhi",
    timeZone: "Asia/Kolkata",
    latitude: 28.6,
    longitude: 77.2,
    resolvedInstantUtc: "2025-04-06T07:00:00.000Z",
    utcOffsetMinutes: 330,
  },
  method: {
    zodiac: "Sidereal (Nirayana)",
    ayanamsa: "Lahiri",
    ayanamsaDegrees: 24.2,
    houses: "Whole sign",
    nodes: "Mean",
    engine: "ephemeris",
  },
  sun: {
    rashi: rashi("Pisces", "Meena", "मीन"),
    candidates: [rashi("Pisces", "Meena", "मीन")],
    certain: true,
    degreeInSign: 22.5,
    nakshatra: { name: "Revati", pada: 1, lord: "Mercury" },
  },
  moon: {
    rashi: rashi("Cancer", "Karka", "कर्क"),
    candidates: [rashi("Cancer", "Karka", "कर्क")],
    certain: true,
    degreeInSign: 14.2,
    nakshatra: { name: "Ashlesha", pada: 2, lord: "Mercury" },
  },
  lagna: { rashi: rashi("Gemini", "Mithuna", "मिथुन"), degreeInSign: 3.1, nakshatra: { name: "Mrigashira", pada: 3, lord: "Mars" } },
  planets: [{ planet: "Sun", rashi: rashi("Pisces", "Meena", "मीन"), degreeInSign: 22.5, house: 11, nakshatra: "Revati", pada: 1 }],
  navamsa: null,
  stableSigns: [],
  dasha: {
    asOf: "2026-10-30",
    moonNakshatra: "Ashlesha",
    mahadasha: { lord: "Mercury", start: "", end: "" },
    antardasha: { lord: "Venus", start: "", end: "" },
  },
  panchang,
  timeKnown: true,
  limitations: ["Rahu and Ketu are the mean lunar nodes."],
  basis: ["Sidereal (Nirayana) zodiac with the Lahiri ayanamsa."],
};

export const unknown: KundaliResult = {
  ...known,
  birth: { ...known.birth, timeOfBirth: null, resolvedInstantUtc: null, utcOffsetMinutes: null },
  sun: {
    rashi: rashi("Pisces", "Meena", "मीन"),
    candidates: [rashi("Pisces", "Meena", "मीन")],
    certain: true,
    degreeInSign: null,
    nakshatra: null,
  },
  moon: {
    rashi: null,
    candidates: [rashi("Cancer", "Karka", "कर्क"), rashi("Leo", "Simha", "सिंह")],
    certain: false,
    degreeInSign: null,
    nakshatra: null,
  },
  lagna: null,
  planets: null,
  dasha: null,
  timeKnown: false,
  navamsa: null,
  stableSigns: [{ planet: "Jupiter", rashi: rashi("Gemini", "Mithuna", "मिथुन") }],
  panchang: {
    ...panchang,
    basis: "sunrise",
    uncertain: true,
    uncertainties: ["Moon Rashi changes during this date (Cancer to Leo); the exact value needs your birth time."],
  },
  limitations: ["Without an exact birth time the Lagna (ascendant), the twelve houses and planetary house placements are not calculated, and none is assumed."],
};
