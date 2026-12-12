/** The calculated Vedic (sidereal, Lahiri) facts that a horoscope was written from. Mirrors backend modules/gochar/facts.ts `PublicFacts`. */
export interface VedicFactsPublic {
  system: string;
  reference: string;
  conventions: string;
  /** Lahiri ayanamsa, MEAN value (no nutation). */
  ayanamsaDegrees: number;
  /** Lahiri ayanamsa, TRUE value (mean + nutation). Optional: readings stored before this field existed lack it. */
  ayanamsaTrueDegrees?: number;
  rashi: { key: string; name: string; lord: string; element: string };
  panchang?: { tithi: string; paksha: string; moonNakshatra: string; moonPada: number };
  saturn: { sadeSati: "rising" | "peak" | "setting" | null; dhaiya: "kantaka" | "ashtama" | null };
  grahas: { graha: string; rashi: string; degree: number; house: number; favourable: boolean; retrograde: boolean; combust: boolean }[];
  events: {
    kind: "ingress" | "station"; when: "in-period" | "upcoming"; planet: string; dateIst: string; date: string; text: string;
    fromRashi?: string; toRashi?: string; house?: number; retrograde?: boolean; inRashi?: string; turns?: "retrograde" | "direct";
  }[];
}
