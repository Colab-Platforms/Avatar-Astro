import { Link, useSearchParams } from "react-router-dom";
import { Badge, Empty, ErrorState, fmtDate, Loading, PageHeader, Pager, Table } from "@/features/admin/panel/ui";
import { cn } from "@/lib/utils";
import { useAdminPayouts } from "../hooks/useAdminAstrologers";
import type { PayoutRowStatus } from "../types";
import { PAYOUT_LABEL, PAYOUT_TONE } from "../payoutLabels";

const PAGE_SIZE = 20;
const TABS: { key: PayoutRowStatus; label: string }[] = [
  { key: "PENDING", label: "Awaiting review" },
  { key: "VERIFIED", label: "Verified" },
  { key: "REJECTED", label: "Rejected" },
];

/** Astrologer payout (bank + PAN) submissions for manual KYC review. */
export default function AstrologerPayoutsPage() {
  const [params, setParams] = useSearchParams();
  const status = (TABS.find((t) => t.key === params.get("status"))?.key ?? "PENDING") as PayoutRowStatus;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const list = useAdminPayouts({ status, page });
  const totalPages = Math.max(1, Math.ceil((list.data?.total ?? 0) / PAGE_SIZE));

  return (
    <div>
      <PageHeader title="Astrologer payouts" subtitle="Bank and PAN details submitted by approved astrologers. Check each against its proofs before verifying." />

      <div role="tablist" aria-label="Payout status" className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={status === t.key}
            type="button"
            onClick={() => setParams({ status: t.key })}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm font-medium",
              status === t.key ? "border-[#803003] bg-[#803003] text-white" : "border-[#DDD6CC] bg-white text-[#1F1B16] hover:bg-[#F7F4EF]",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {list.isLoading && <Loading label="Loading payout submissions…" />}
      {list.error && <ErrorState message="Could not load payout submissions." onRetry={() => list.refetch()} />}
      {list.data && list.data.items.length === 0 && <Empty title="Nothing here" hint={status === "PENDING" ? "No payout details are waiting for review." : undefined} />}
      {list.data && list.data.items.length > 0 && (
        <>
          <Table head={["Astrologer", "Type", "Status", "Submitted", ""]}>
            {list.data.items.map((item) => (
              <tr key={item.id}>
                <td className="px-3 py-2.5 font-medium">{item.profile.displayName}</td>
                <td className="px-3 py-2.5">{item.isChange ? <Badge tone="warn">Change request</Badge> : <Badge>First submission</Badge>}</td>
                <td className="px-3 py-2.5"><Badge tone={PAYOUT_TONE[item.status]}>{PAYOUT_LABEL[item.status]}</Badge></td>
                <td className="px-3 py-2.5 text-[#6B6259]">{fmtDate(item.submittedAt)}</td>
                <td className="px-3 py-2.5 text-right">
                  <Link to={`/admin/astrologers/payouts/${item.id}`} className="text-sm font-medium text-[#803003] underline">Open</Link>
                </td>
              </tr>
            ))}
          </Table>
          <Pager page={page} totalPages={totalPages} total={list.data.total} onPage={(p) => setParams({ status, page: String(p) })} />
        </>
      )}
    </div>
  );
}
