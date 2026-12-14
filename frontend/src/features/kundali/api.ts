import { authRequest } from "@/lib/authClient";
import type { KundaliRequest, KundaliResult, MatchPerson, MatchResult, PartialMatchResult } from "./types";

// Stateless (nothing is stored), but generating a result needs a signed-in user: the server returns 401 otherwise.
export const kundaliApi = {
  calculate(body: KundaliRequest) {
    return authRequest<KundaliResult>("/gemstone-calculator/kundali", { method: "POST", body });
  },
  /** Ashtakoota + Mangal Dosha. Without a birth time or place for either person, a PartialMatchResult (score range) comes back. */
  match(a: MatchPerson, b: MatchPerson) {
    return authRequest<MatchResult | PartialMatchResult>("/gemstone-calculator/match", { method: "POST", body: { a, b } });
  },
};
