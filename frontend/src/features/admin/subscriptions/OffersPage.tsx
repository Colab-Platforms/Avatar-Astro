import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { formatPaise } from "@/features/subscription/offer";
import { usePanel } from "../panel/api";
import { QueryView } from "../panel/QueryView";
import { Badge, Empty, ghostBtn, inputClass, PageHeader, Pager, primaryBtn, Table } from "../panel/ui";
import { fmtIst } from "./ist";
import { STATUS_LABEL, STATUS_TONE, type OfferRow, type OfferStatus, type Paged } from "./offers";

const STATUSES = Object.keys(STATUS_LABEL) as OfferStatus[];

export default function OffersPage() {
  const [params, setParams] = useSearchParams();
  const status = STATUSES.includes(params.get("status") as OfferStatus) ? (params.get("status") as OfferStatus) : "";
  const search = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const set = (patch: Record<string, string>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("page");
      for (const [k, v] of Object.entries(patch)) if (v) next.set(k, v); else next.delete(k);
      return next;
    }, { replace: true });

  const query = new URLSearchParams();
  if (search) query.set("q", search);
  if (status) query.set("status", status);
  query.set("page", String(page));
  const q = usePanel<Paged<OfferRow>>(`/subscriptions/offers?${query}`, { placeholderData: (p) => p });
  const create = <Link to="/admin/subscriptions/offers/new" className={primaryBtn}><Plus className="h-4 w-4" aria-hidden="true" /> New offer</Link>;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Promotional Offers" subtitle="What customers can buy, at what price and with which gifts. Changing a price never changes an order that is already paid." actions={create} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="w-full text-xs text-[#6B6259] sm:w-64">Search
          <input
            type="search" className={`${inputClass} mt-1 block`} defaultValue={search} placeholder="Offer title"
            onChange={(e) => { const v = e.target.value.trim(); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => set({ q: v }), 300); }}
          />
        </label>
        <label className="w-full text-xs text-[#6B6259] sm:w-48">Status
          <select className={`${inputClass} mt-1 block`} value={status} onChange={(e) => set({ status: e.target.value })}>
            <option value="">All except archived</option>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </label>
      </div>
      <QueryView q={q}>
        {(d) => d.items.length === 0 ? (
          <div className="rounded-xl border border-[#E8E3DC] bg-white pb-8 text-center">
            {search || status
              ? <Empty title="No offers match" hint="Try another title or status." />
              : <><Empty title="No offers yet" hint="Create a draft. Customers see nothing until you publish it." /><Link to="/admin/subscriptions/offers/new" className={ghostBtn}>New offer</Link></>}
          </div>
        ) : (
          <>
            <Table head={["Offer", "Status", "Price now", "Next price"]} label="Promotional offers">
              {d.items.map((o) => (
                <tr key={o.id} className="align-top">
                  <td className="px-3 py-3">
                    <Link to={`/admin/subscriptions/offers/${o.id}`} className="block max-w-xs break-words font-medium text-[#803003] underline-offset-2 hover:underline">{o.title}</Link>
                    {o.hasDraft && o.status !== "DRAFT" && <span className="mt-0.5 block text-xs text-[#6B6259]">Unpublished changes</span>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3"><Badge tone={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status]}</Badge></td>
                  <td className="px-3 py-3">
                    {o.live ? <><span className="font-medium">{formatPaise(o.live.pricePaise)}</span>{o.live.endsAt && <span className="block text-xs text-[#6B6259]">Ends {fmtIst(o.live.endsAt)}</span>}</> : <span className="text-[#6B6259]">Not on sale</span>}
                  </td>
                  <td className="px-3 py-3">{o.scheduled ? <span>{formatPaise(o.scheduled.pricePaise)} from {fmtIst(o.scheduled.effectiveFrom)}</span> : <span className="text-[#6B6259]">None</span>}</td>
                </tr>
              ))}
            </Table>
            <Pager page={d.page} totalPages={d.totalPages} total={d.total} onPage={(p) => set({ page: String(p) })} />
          </>
        )}
      </QueryView>
    </div>
  );
}
