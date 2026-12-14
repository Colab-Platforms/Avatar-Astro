/** Shape returned by POST /api/gemstone-calculator/kundali (mirrors backend kundali.ts). */
import type { PanchangDetails, PlaceResult } from "@/features/ratna/types";

export interface RashiRef {
  /** Internal engine id of the sidereal sign (an English sign name used as a code, e.g. "Aries" = Mesha). Not a tropical/Western sign and not shown to users; `name` is the Rashi name. */
  sign: string;
  name: string;
  hindi: string;
}

export interface NakshatraRef {
  name: string;
  pada: number | null;
  lord: string;
}

export interface LuminaryResult {
  rashi: RashiRef | null;
  candidates: RashiRef[];
  certain: boolean;
  degreeInSign: number | null;
  nakshatra: NakshatraRef | null;
}

/** One house of a chart, calculated by the server (backend/src/modules/gemstone/houses.ts). */
export interface HouseAspect { planet: string; fromHouse: number; aspect: number }
export interface HouseInfo {
  house: number;
  sign: string;
  lord: string;
  lordPlacement: { house: number; sign: string };
  planets: string[];
  aspectedBy: HouseAspect[];
}

export interface KundaliResult {
  birth: {
    dateOfBirth: string;
    timeOfBirth: string | null;
    place: string;
    timeZone: string;
    latitude: number;
    longitude: number;
    resolvedInstantUtc: string | null;
    utcOffsetMinutes: number | null;
  };
  method: {
    zodiac: string;
    ayanamsa: string;
    /** The ayanamsa option the caller asked for, echoed. "icrc" and "sweph" are the SAME corrected Lahiri calculation (see backend chart.engine.ts). */
    ayanamsaMode?: AyanamsaMode;
    /** Lahiri ayanamsa, MEAN value (no nutation); kept under this name for compatibility. */
    ayanamsaDegrees: number | null;
    /** Lahiri ayanamsa, TRUE value (mean + nutation): the value subtracted from the planets and the Ascendant. Optional: older responses lack it. */
    ayanamsaTrueDegrees?: number | null;
    houses: string;
    nodes: string;
    engine: string;
  };
  sun: LuminaryResult;
  moon: LuminaryResult;
  lagna: null | { rashi: RashiRef; degreeInSign: number; nakshatra: NakshatraRef };
  planets:
    | null
    | { planet: string; rashi: RashiRef; degreeInSign: number; house: number; nakshatra: string; pada: number }[];
  navamsa: null | { lagna: RashiRef; planets: { planet: string; rashi: RashiRef; house: number }[] };
  /** Per-house details for D1 and D9. Absent from older servers and when the birth time is unknown. */
  houses?: null | { d1: HouseInfo[]; d9: HouseInfo[] };
  stableSigns: { planet: string; rashi: RashiRef }[];
  dasha: null | {
    asOf: string;
    moonNakshatra: string;
    mahadasha: { lord: string; start: string; end: string };
    antardasha: { lord: string; start: string; end: string };
  };
  panchang: PanchangDetails;
  timeKnown: boolean;
  limitations: string[];
  basis: string[];
}

export type AyanamsaMode = "icrc" | "sweph";

export interface KundaliRequest {
  ayanamsa?: AyanamsaMode;
  dateOfBirth: string;
  timeOfBirth: string | null;
  timeUnknown: boolean;
  place: Pick<PlaceResult, "name" | "admin1" | "country" | "latitude" | "longitude" | "timezone">;
}

export interface KootaScore { koota: string; max: number; score: number; a: string; b: string; note: string }
export interface MatchDosha { name: "Nadi Dosha" | "Bhakoot Dosha"; present: boolean; cancelled: boolean; note: string }
export interface MatchResult {
  a: KundaliResult;
  b: KundaliResult;
  ashtakoota: {
    total: number; max: 36; kootas: KootaScore[]; doshas: MatchDosha[]; band: string; method: string[];
    moons: { a: { sign: string; nakshatra: string; pada: number }; b: { sign: string; nakshatra: string; pada: number } };
  };
  mangal: { a: { present: boolean; marsHouse: number; note: string }; b: { present: boolean; marsHouse: number; note: string }; verdict: string };
}
/** A person in a match request. Time and place are optional and are never filled in with a default. */
export type MatchPerson = Omit<KundaliRequest, "ayanamsa" | "place"> & { place: KundaliRequest["place"] | null };

export interface PartialPerson {
  timeGiven: boolean;
  placeGiven: boolean;
  moonSigns: string[];
  nakshatras: string[];
  venusSign: string | null;
  chart: KundaliResult | null;
  mangal: { present: boolean; marsHouse: number; note: string } | null;
}
/** Returned instead of MatchResult when anyone's birth time or birthplace is missing: a range, never one exact claim. */
export interface PartialMatchResult {
  mode: "partial";
  a: PartialPerson;
  b: PartialPerson;
  total: { min: number; max: number; of: 36 };
  kootas: { koota: string; max: number; low: number; high: number }[];
  doshas: { name: "Nadi Dosha" | "Bhakoot Dosha"; status: "absent" | "present" | "cancelled" | "uncertain" }[];
  mangalVerdict: string | null;
  limitations: string[];
}
