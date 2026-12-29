import { fmtIstDate, formatPaise } from "@/features/subscription/offer";
import { QueryView } from "../panel/QueryView";
import { Badge, Empty, ghostBtn, inputClass, PageHeader, Pager, Table } from "../panel/ui";
import { fmtIst } from "./ist";
import { cell, Customer, OrderLink, SearchBox } from "./orderList";
import { useOrderList } from "./useOrderList";
import { EMAILS_OFF, kundalis, PAYMENT, REVIEW, STAGE, STAGES } from "./orders";

export default function OrdersPage() {
  const { params, set, q } = useOrderList({}, ["payment", "stage", "attention", "emails"]);
  const filtered = ["q", "payment", "stage", "attention", "emails"].some((k) => params.get(k));
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Subscription Orders" subtitle="Every purchase of a promotional offer. Amounts and gifts are the ones the customer bought, whatever the offer says today." />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <SearchBox value={params.get("q") ?? ""} onSearch={(v) => set({ q: v })} />
        <label className="w-[calc(50%-0.375rem)] text-xs text-[#6B6259] sm:w-40">Payment
          <select className={`${inputClass} mt-1 block`} value={params.get("payment") ?? ""} onChange={(e) => set({ payment: e.target.value })}>
            <option value="">All</option><option value="PAID">Paid</option><option value="UNPAID">Not paid</option>
          </select>
        </label>
        <label className="w-[calc(50%-0.375rem)] text-xs text-[#6B6259] sm:w-48">Gifts
          <select className={`${inputClass} mt-1 block`} value={params.get("stage") ?? ""} onChange={(e) => set({ stage: e.target.value })}>
            <option value="">All</option>{STAGES.map((s) => <option key={s} value={s}>{STAGE[s].label}</option>)}
          </select>
        </label>
        <label className="flex min-h-[38px] items-center gap-2 text-sm text-[#1F1B16]">
          <input type="checkbox" className="h-4 w-4 accent-[#803003]" checked={params.get("attention") === "1"} onChange={(e) => set({ attention: e.target.checked ? "1" : "" })} />Needs attention
        </label>
        {filtered && <button type="button" className={ghostBtn} onClick={() => set({ q: "", payment: "", stage: "", attention: "", emails: "" })}>Clear filters</button>}
      </div>
      <QueryView q={q}>
        {(d) => (
          <div aria-busy={q.isPlaceholderData} className={q.isPlaceholderData ? "opacity-60" : undefined}>
            {d.unmatchedEvents > 0 && (
              <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {d.unmatchedEvents === 1 ? "1 payment message from Razorpay does" : `${d.unmatchedEvents} payment messages from Razorpay do`} not belong to any order we know. We keep trying to match them. If this does not clear within a day, compare the payments in the Razorpay Dashboard.
              </p>
            )}
            {d.emailStatus !== "ON" && <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{EMAILS_OFF[d.emailStatus]}</p>}
            {d.failedEmails > 0 && params.get("emails") !== "failed" && (
              <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {d.failedEmails === 1 ? "1 order has an email that could not be sent." : `${d.failedEmails} orders have an email that could not be sent.`}{" "}
                <button type="button" className="font-medium underline underline-offset-2" onClick={() => set({ q: "", payment: "", stage: "", attention: "", emails: "failed" })}>{d.failedEmails === 1 ? "Show it" : "Show them"}</button>
              </p>
            )}
            {params.get("emails") === "failed" && <p role="status" className="mb-4 text-sm text-[#6B6259]">Only orders with an email that could not be sent. Open one and look under Emails.</p>}
            {d.items.length === 0 ? (
              <div className="rounded-xl border border-[#E8E3DC] bg-white">{filtered ? <Empty title="No orders match" hint="Try another search or clear the filters." /> : <Empty title="No orders yet" hint="Orders appear here as soon as a customer starts to pay." />}</div>
            ) : (
              <>
                <Table head={["Order", "Customer", "Payment", "Subscription", "Gifts"]} label="Subscription orders">
                  {d.items.map((o) => (
                    <tr key={o.id}>
                      <td className={cell}><OrderLink order={o} /><span className="block max-w-[14rem] break-words text-xs text-[#6B6259]">{o.offerTitle}</span><span className="block whitespace-nowrap text-xs text-[#6B6259]">{fmtIst(o.createdAt)}</span></td>
                      <td className={cell}><Customer of={o.customer} /></td>
                      <td className={cell}>
                        <span className="mb-1 block font-medium tabular-nums">{formatPaise(o.amountPaise)}</span><Badge tone={PAYMENT[o.state].tone}>{PAYMENT[o.state].label}</Badge>
                        {o.review && <span className="mt-1 block text-xs font-medium text-red-800">{REVIEW[o.review.reason].title}</span>}
                      </td>
                      <td className={`${cell} whitespace-nowrap`}>{o.subscription ? <>Until {fmtIstDate(o.subscription.endsAt)}</> : <span className="text-[#6B6259]">None</span>}</td>
                      <td className={cell}>
                        {o.gift ? (
                          <><Badge tone={STAGE[o.gift.stage].tone}>{STAGE[o.gift.stage].label}</Badge>
                            {o.gift.family && <span className="mt-1 block whitespace-nowrap text-xs text-[#6B6259]">{kundalis(o.gift.family)}</span>}
                            {o.gift.trackingNumber && <span className="mt-1 block max-w-[12rem] break-all text-xs text-[#6B6259]">{o.gift.courier} {o.gift.trackingNumber}</span>}</>
                        ) : <span className="text-[#6B6259]">None</span>}
                      </td>
                    </tr>
                  ))}
                </Table>
                <Pager page={d.page} totalPages={d.totalPages} total={d.total} onPage={(p) => set({ page: String(p) })} />
              </>
            )}
          </div>
        )}
      </QueryView>
    </div>
  );
}
