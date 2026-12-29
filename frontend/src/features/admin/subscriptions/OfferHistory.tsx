import { useState } from "react";
import { formatPaise } from "@/features/subscription/offer";
import { usePanel } from "../panel/api";
import { QueryView } from "../panel/QueryView";
import { Badge, Card, Pager, Table } from "../panel/ui";
import { fmtIst } from "./ist";
import type { OfferDetail, OfferVersion, Paged } from "./offers";

interface AuditRow { id: string; action: string; actorEmail: string | null; summary: string; createdAt: string }

function stateOf(offer: OfferDetail, v: OfferVersion) {
  if (v.state === "WITHDRAWN") return <Badge>Cancelled</Badge>;
  if (v.id === offer.live?.id) return <Badge tone="good">On sale</Badge>;
  if (v.id === offer.scheduled?.id) return <Badge tone="warn">Scheduled</Badge>;
  return <Badge>Past</Badge>;
}

export function OfferHistory({ offer }: { offer: OfferDetail }) {
  const [page, setPage] = useState(1);
  const audit = usePanel<Paged<AuditRow>>(`/subscriptions/offers/${offer.id}/audit?page=${page}`, { placeholderData: (p) => p });
  return (
    <div className="mt-6 space-y-6">
      {offer.history.length > 0 && (
        <Card title="Published versions" description="A published version is never edited. Orders keep the version they were bought with.">
          <Table head={["Version", "Price", "Plan", "Gifts", "From", "Reason"]} label="Published versions">
            {offer.history.map((v) => (
              <tr key={v.id} className="align-top">
                <td className="px-3 py-2.5"><span className="mr-2 font-medium">{v.versionNumber}</span>{stateOf(offer, v)}</td>
                <td className="px-3 py-2.5">{formatPaise(v.pricePaise ?? 0)}</td>
                <td className="px-3 py-2.5">{v.planName} ({v.planDurationDays} days)</td>
                <td className="max-w-[16rem] break-words px-3 py-2.5">{v.gifts.map((g) => (g.quantity > 1 ? `${g.quantity}\u00a0×\u00a0${g.title}` : g.title)).join(", ")}</td>
                <td className="px-3 py-2.5">{v.effectiveFrom && fmtIst(v.effectiveFrom)}</td>
                <td className="max-w-[14rem] break-words px-3 py-2.5">{v.changeReason ?? "None given"}</td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      <Card title="Activity" description="Every change to this offer, newest first.">
        <QueryView q={audit}>
          {(d) => (
            <>
              <ul className="divide-y divide-[#EEE9E2]">
                {d.items.map((a) => (
                  <li key={a.id} className="py-2.5 text-sm">
                    <p className="break-words text-[#1F1B16]">{a.summary}</p>
                    <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-[#6B6259]"><span className="break-all">{a.actorEmail ?? "Unknown"}</span><span>{fmtIst(a.createdAt)}</span></p>
                  </li>
                ))}
              </ul>
              {d.totalPages > 1 && <Pager page={d.page} totalPages={d.totalPages} total={d.total} onPage={setPage} />}
            </>
          )}
        </QueryView>
      </Card>
    </div>
  );
}
