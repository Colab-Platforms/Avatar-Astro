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
  /** True once the price read shows the tool is priced AND the wallet cannot cover it: the reading is
   *  withheld (free report still renders) and we never auto-charge. */
  const [blockedNoCoins, setBlockedNoCoins] = useState(false);
  const inFlight = useRef(false);
  const startedRef = useRef(false);

  // Price read on mount, then decide affordability. `started` flips once the decision is made so the
  // auto-generate effect runs exactly once.
  const [started, setStarted] = useState(false);
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await authedFetch(`${AUTH_API_BASE_URL}/palm-reading/ai-narrative/price`);
        const body = await res.json().catch(() => null);
        if (active && res.ok && body?.success) {
          const p = body.data as NarrativePrice;
          setPrice(p);
          if (p.priced && !p.canAfford) setBlockedNoCoins(true);
        }
      } catch { /* price is best-effort; the POST's 403 is the real affordability gate */ }
      finally { if (active) setStarted(true); }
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

  // Auto-generate once, as soon as affordability is known — the written reading is the default output.
  useEffect(() => {
    if (!started || startedRef.current || blockedNoCoins) return;
    startedRef.current = true;
    void generate();
  }, [started, blockedNoCoins, generate]);

  return { price, narrative, loading, error, needsRecharge, setNeedsRecharge, blockedNoCoins, generate };
}
