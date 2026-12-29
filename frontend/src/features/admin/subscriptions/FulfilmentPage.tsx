import { useState } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { errorMessage, panelDownloadCsv } from "../panel/api";
import { QueryView } from "../panel/QueryView";
import { Badge, Empty, PageHeader, Pager, Table } from "../panel/ui";
import { ActionButton } from "./ActionButton";
import { fmtIst } from "./ist";
import { cell, Customer, OrderLink, SearchBox } from "./orderList";
import { useOrderList } from "./useOrderList";
import { giftLine, kundalis, REVIEW, STAGE, STAGES, type Stage } from "./orders";

/** The parcels, one stage at a time, the longest waiting first. */
export default function FulfilmentPage() {
  const { params, set, q } = useOrderList({ stage: "TO_CHECK", sort: "oldest" }, ["stage"]);
  const chosen = params.get("stage") as Stage;
  const stage: Stage = STAGES.includes(chosen) ? chosen : "TO_CHECK";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const exportCsv = async () => {
    setBusy(true); setError(null);
    try { await panelDownloadCsv(`/subscriptions/orders/export?stage=${stage}`, "mybhagya-parcels.csv"); } catch (e) { setError(errorMessage(e)); }
    setBusy(false);
  };
  const { label, text } = STAGE[stage];
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Gift Fulfilment" subtitle="Check the customer's details, prepare the gifts by hand and send one parcel for each order." />
      <QueryView q={q}>
        {(d) => (
          <>
            <nav aria-label="Stages" className="mb-5 flex flex-wrap gap-2">
              {STAGES.map((s) => (
                <Link key={s} to={`?stage=${s}`} replace onClick={() => setError(null)} aria-current={s === stage ? "page" : undefined}
                  className={cn("inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#803003]", s === stage ? "border-[#803003] bg-[#803003] font-medium text-white" : "border-[#DDD6CC] bg-white text-[#1F1B16] hover:bg-[#F7F4EF]")}>
                  {STAGE[s].label} <span className={cn("tabular-nums", s === stage ? "text-white" : d.stages[s] ? "font-medium" : "text-[#756B61]")}>{d.stages[s]}</span>
                </Link>
              ))}
            </nav>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <SearchBox value={params.get("q") ?? ""} onSearch={(v) => set({ q: v })} />
              <ActionButton off={busy || d.stages[stage] === 0} onClick={() => void exportCsv()}>Export addresses</ActionButton>
            </div>
            {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">{error}</p>}
            <div aria-busy={q.isPlaceholderData} className={q.isPlaceholderData ? "opacity-60" : undefined}>
            {d.items.length === 0 ? (
              <div className="rounded-xl border border-[#E8E3DC] bg-white">{params.get("q") ? <Empty title="No parcels match" hint="The search looks only at this stage. Use Subscription Orders to search everywhere." /> : <Empty title="Nothing at this stage" hint={text} />}</div>
            ) : (
              <>
                <Table head={["Order", "Customer", "Gifts", "Family profiles", "Courier", "Last change"]} label={`Parcels: ${label}`}>
                  {d.items.map((o) => (
                    <tr key={o.id}>
                      <td className={cell}><OrderLink order={o} />{o.review && <span className="mt-1 block"><Badge tone="bad">{REVIEW[o.review.reason].title}</Badge></span>}</td>
                      <td className={cell}><Customer of={o.customer} /></td>
                      <td className={cell}><ul className="max-w-[16rem] space-y-0.5 break-words text-xs">{o.gift?.items.map((i) => <li key={i.title}>{giftLine(i)}</li>)}</ul></td>
                      <td className={`${cell} whitespace-nowrap`}>{o.gift?.family ? kundalis(o.gift.family) : <span className="text-[#6B6259]">None needed</span>}</td>
                      <td className={`${cell} max-w-[12rem] break-words`}>{o.gift?.trackingNumber ? <>{o.gift.courier}<span className="block break-all text-xs text-[#6B6259]">{o.gift.trackingNumber}</span></> : <span className="text-[#6B6259]">Not sent</span>}</td>
                      <td className={`${cell} whitespace-nowrap text-xs`}>{o.gift && fmtIst(o.gift.updatedAt)}</td>
                    </tr>
                  ))}
                </Table>
                <Pager page={d.page} totalPages={d.totalPages} total={d.total} onPage={(p) => set({ page: String(p) })} />
              </>
            )}
            </div>
          </>
        )}
      </QueryView>
    </div>
  );
}
