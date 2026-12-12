import type { KundaliResult } from "../types";
import type { PlaceResult } from "@/features/ratna/types";

export interface ChartData {
  name: string;
  zodiac: string;
  lifePath: number;
  dob: string;
  time: string;
  place: Pick<PlaceResult, "name" | "country" | "latitude" | "longitude" | "timezone"> & Partial<PlaceResult>;
  kundali: KundaliResult | null;
}
