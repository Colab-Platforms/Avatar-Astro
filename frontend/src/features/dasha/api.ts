import { authRequest } from "@/lib/authClient";
import type { DashaBirthRequest, DashaReport } from "./types";

/** The birth details are re-sent each time; the server validates them and recomputes everything (dates, Nakshatra, periods). */
export const dashaApi = {
  report: (b: DashaBirthRequest) => authRequest<DashaReport>("/dasha/report", { method: "POST", body: b }),
};
