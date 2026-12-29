import { useSearchParams } from "react-router-dom";
import { usePanel } from "../panel/api";
import type { OrderList } from "./orders";

/** Search, filters and page live in the address, so a list can be reloaded, shared and returned to. */
export function useOrderList(fixed: Record<string, string>, filters: string[]) {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const query = new URLSearchParams(fixed);
  for (const key of ["q", ...filters]) { const v = params.get(key); if (v) query.set(key, v); }
  query.set("page", String(page));
  const set = (patch: Record<string, string>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("page");
      for (const [k, v] of Object.entries(patch)) if (v) next.set(k, v); else next.delete(k);
      return next;
    }, { replace: true });
  return { params, set, q: usePanel<OrderList>(`/subscriptions/orders?${query}`, { placeholderData: (p) => p }) };
}
