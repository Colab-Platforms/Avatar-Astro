import { API_BASE_URL } from "@/lib/api";
import { authedFetch } from "@/lib/authedFetch";

/** Counts a model reply the app refused. Only the feature and a reason code are sent, never any message text. */
export function logRejection(feature: "guru" | "karma", reason: string): void {
  void authedFetch(`${API_BASE_URL}/knowledge/rejections`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ feature, reason }),
  })?.catch?.(() => {});
}
