export type DashaLevel = "mahadasha" | "antardasha" | "pratyantardasha";

export interface DashaPeriod {
  lord: string;
  level: DashaLevel;
  start: string;
  end: string;
  /** Calendar dates at the birth place, YYYY-MM-DD. */
  startLocal: string;
  endLocal: string;
  days: number;
  startsBeforeBirth?: boolean;
  children?: DashaPeriod[];
}

export interface DashaTimeline {
  engineVersion: string;
  yearConvention: string;
  timeZone: string;
  birthUtc: string;
  nakshatra: { name: string; pada: number; lord: string; moonLongitude: number; elapsedFraction: number; remainingFraction: number };
  balanceAtBirth: { lord: string; years: number; days: number; ymd: { years: number; months: number; days: number } };
  mahadashas: DashaPeriod[];
}

export interface CurrentPeriod extends Omit<DashaPeriod, "children"> { remainingDays: number }

export interface CurrentDasha {
  asOf: string;
  mahadasha: CurrentPeriod | null;
  antardasha: CurrentPeriod | null;
  pratyantardasha: CurrentPeriod | null;
  upcoming: { level: "mahadasha" | "antardasha"; lord: string; parent?: string; start: string; startLocal: string }[];
}

export interface DashaInterpretation {
  source: "rules";
  disclaimer: string;
  birth: { title: string; text: string };
  balance: { title: string; text: string };
  periods: { level: string; lord: string; start: string; end: string; summary: string; chartLinks: string[] }[];
  upcoming: { title: string; items: string[] };
  areas: { id: string; title: string; text: string }[];
  opportunities: string[];
  challenges: string[];
  remedies: { lord: string; text: string }[];
  advanced: { title: string; items: { label: string; value: string }[] };
  chartNote: string | null;
}

export interface DashaReport {
  engineVersion: string;
  generatedAt: string;
  timeline: DashaTimeline;
  current: CurrentDasha;
  interpretation: DashaInterpretation;
}

export interface DashaBirthRequest {
  dateOfBirth: string;
  timeOfBirth: string | null;
  timeUnknown: boolean;
  place: { name: string; admin1?: string | null; country?: string | null; latitude: number; longitude: number; timezone: string };
}

