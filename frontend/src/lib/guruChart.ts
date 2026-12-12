import { API_BASE_URL } from "@/lib/api";
import { authedFetch } from "@/lib/authedFetch";

/** The chart facts are calculated and turned into instructions on the server; the browser only shows whether the chart is usable. */
export interface GuruFact { factKey: string | null; text: string }
export type GuruChart =
  | { available: false; reason: string }
  | { available: true; timeKnown: boolean; core: GuruFact[]; placements: GuruFact[]; notes?: string[] };

/** The signed-in user's chart facts, calculated by the server from their saved birth details. Null if it cannot be read. */
export async function fetchGuruChart(): Promise<GuruChart | null> {
  try {
    const res = await authedFetch(`${API_BASE_URL}/inner-voice/my-chart`);
    const data = await res.json();
    return res.ok && data?.success ? (data.data as GuruChart) : null;
  } catch {
    return null;
  }
}
