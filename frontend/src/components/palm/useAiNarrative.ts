import { useCallback, useEffect, useRef, useState } from "react";
import { authedFetch } from "@/lib/authedFetch";
import { AUTH_API_BASE_URL } from "@/lib/authClient";
import type { PalmObservation } from "../../../../backend/src/modules/palmistry/observation";

export interface PalmNarrative {
  overview: string;
  sections: { title: string; body: string }[];
  closing: string;
}
export interface NarrativePrice { priced: boolean; coins: number | null; walletCoins: number; canAfford: boolean }

/** Drives the opt-in, coin-billed AI reading: reads the price on mount, generates on demand, and flags when
 *  the balance is short so the caller can open the recharge modal. */
export function useAiNarrative(observation: PalmObservation) {
  const [price, setPrice] = useState<NarrativePrice | null>(null);
  const [narrative, setNarrative] = useState<PalmNarrative | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsRecharge, setNeedsRecharge] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await authedFetch(`${AUTH_API_BASE_URL}/palm-reading/ai-narrative/price`);
        const body = await res.json().catch(() => null);
        if (active && res.ok && body?.success) setPrice(body.data as NarrativePrice);
      } catch { /* price is best-effort; the button still works and the POST is the real gate */ }
    })();
    return () => { active = false; };
  }, []);

  const generate = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError(null);
    setNeedsRecharge(false);
    try {
      const res = await authedFetch(`${AUTH_API_BASE_URL}/palm-reading/ai-narrative`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ observation }),
      });
      const body = await res.json().catch(() => null);
      if (res.status === 403) { setNeedsRecharge(true); return; }
      if (!res.ok || body?.success !== true || !body.data?.narrative) { setError("unavailable"); return; }
      setNarrative(body.data.narrative as PalmNarrative);
    } catch {
      setError("unavailable");
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [observation]);

  return { price, narrative, loading, error, needsRecharge, setNeedsRecharge, generate };
}
