import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { Badge, Empty, ErrorState, fmtDate, ghostBtn, inputClass, Loading, PageHeader, Pager, Table } from "@/features/admin/panel/ui";
import { useAdminApplications } from "../hooks/useAdminAstrologers";
import type { AdminApplicationListItem, AdminApplicationListProfile, AstrologerApplicationStatus } from "../types";

const STATUS_OPTIONS: AstrologerApplicationStatus[] = [
  "DRAFT", "SUBMITTED", "UNDER_REVIEW", "MORE_INFORMATION_REQUIRED", "INTERVIEW_PENDING", "APPROVED", "REJECTED", "WITHDRAWN", "SUSPENDED",
];

const STATUS_LABELS: Record<AstrologerApplicationStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under review",
  MORE_INFORMATION_REQUIRED: "More info required",
  INTERVIEW_PENDING: "Interview pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  SUSPENDED: "Suspended",
};

const STATUS_TONE: Record<AstrologerApplicationStatus, "neutral" | "good" | "bad" | "warn"> = {
  DRAFT: "neutral", SUBMITTED: "neutral", UNDER_REVIEW: "warn", MORE_INFORMATION_REQUIRED: "warn",
  INTERVIEW_PENDING: "warn", APPROVED: "good", REJECTED: "bad", WITHDRAWN: "neutral", SUSPENDED: "bad",
};

/** Public-site name and visibility for an approved application, or a dash before approval. */
function PublicProfileCell({ profile, applicationName }: { profile: AdminApplicationListProfile | null; applicationName: string | null }) {
  if (!profile) return <span className="text-[#8C8379]">—</span>;

  const appName = applicationName?.trim() || "";
  const renamed = Boolean(appName) && profile.displayName.trim() !== appName;

  const [label, dotClass, textClass]: [string, string, string] = profile.isSuspended
    ? ["Suspended", "bg-red-600", "text-red-800"]
    : profile.isDemo
      ? ["Demo", "bg-[#8C8379]", "text-[#6B6259]"]
      : profile.isPublished
        ? ["Live", "bg-emerald-600", "text-emerald-800"]
        : ["Unpublished", "bg-amber-500", "text-amber-800"];

  return (
    <div className="min-w-0">
      <a
        href={`/astrologers/${profile.slug}`}
        target="_blank"
        rel="noreferrer"
        title={`Open public profile for ${profile.displayName} (opens in new tab)`}
        className="group inline-flex max-w-full items-center gap-1 font-medium text-[#1F1B16] transition-colors hover:text-[#803003] hover:underline focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#803003]"
      >
        <span className="truncate">{profile.displayName}</span>
        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#8C8379] transition-colors group-hover:text-[#803003]" aria-hidden="true" />
      </a>
      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap font-medium ${textClass}`}>
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} aria-hidden="true" />
          {label}
        </span>
        {renamed && (
          <>
            <span className="text-[#C9BFB2]" aria-hidden="true">·</span>
            <span
              className="whitespace-nowrap text-amber-800"
              title={`Application name: ${appName}`}
            >
              Name differs
            </span>
          </>
        )}
      </div>
    </div>
  );
}

function DocumentsSummary({ verified, pending }: { verified: number; pending: number }) {
  return (
    <div className="whitespace-nowrap text-xs tabular-nums text-[#6B6259]">
      <span className="block">{verified} verified</span>
      <span className={pending > 0 ? "block font-medium text-amber-800" : "block text-[#8C8379]"}>{pending} pending</span>
    </div>
  );
}

function ApplicantCell({ item }: { item: AdminApplicationListItem }) {
  const name = item.displayName || item.fullLegalName || "—";
  const contact = [item.email, item.phone].filter(Boolean);
  return (
    <div className="min-w-0">
      <span className="block truncate font-medium text-[#1F1B16]">{name}</span>
      {contact.length > 0 && (
        <span className="mt-0.5 block truncate text-xs text-[#6B6259]">
          {contact.join(" · ")}
        </span>
      )}
    </div>
  );
}

export default function AstrologerApplicationsPage() {
  const [params, setParams] = useSearchParams();
  const urlSearch = params.get("search") ?? "";
  const [search, setSearch] = useState(urlSearch);
  const status = (params.get("status") as AstrologerApplicationStatus | null) ?? undefined;
  const page = Number(params.get("page")) || 1;

  useEffect(() => {
    setSearch(urlSearch);
  }, [urlSearch]);

  const query = useAdminApplications({ status, search: urlSearch || undefined, page, pageSize: 20 });
  const hasFilters = Boolean(status || urlSearch);

  const setFilter = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  };

  const applySearch = () => {
    const trimmed = search.trim();
    if (trimmed !== urlSearch) setFilter("search", trimmed || null);
  };

  const clearFilters = () => {
    setSearch("");
    setParams(new URLSearchParams());
  };

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <PageHeader title="Applications" subtitle="Every astrologer application submitted on the platform." />

      <div className="flex flex-wrap items-center gap-2">
        <input
          className={`${inputClass} w-full sm:max-w-xs`}
          placeholder="Search name, public name, email, phone…"
          aria-label="Search applications"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") applySearch(); }}
          onBlur={applySearch}
        />
        <select
          className={`${inputClass} w-full sm:w-auto sm:min-w-[200px]`}
          aria-label="Filter by status"
          value={status ?? ""}
          onChange={(e) => setFilter("status", e.target.value || null)}
        >
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        {hasFilters && (
          <button type="button" className={ghostBtn} onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>

      {query.isLoading && <Loading />}
      {query.error && <ErrorState message="Could not load applications." onRetry={() => query.refetch()} />}
      {query.data && query.data.items.length === 0 && (
        <Empty
          title="No applications match these filters"
          hint={hasFilters ? "Try adjusting your search or status filter." : undefined}
        />
      )}
      {query.data && query.data.items.length > 0 && (
        <>
          <div className="hidden lg:block">
            <Table head={["Applicant", "Public profile", "Specialty", "Status", "Documents", "Applied", ""]}>
              {query.data.items.map((a) => (
                <tr key={a.id} className="transition-colors hover:bg-[#FAF8F5]">
                  <td className="max-w-[260px] px-3 py-3 align-middle">
                    <ApplicantCell item={a} />
                  </td>
                  <td className="max-w-[240px] px-3 py-3 align-middle">
                    <PublicProfileCell profile={a.profile} applicationName={a.displayName || a.fullLegalName} />
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <span className="block font-medium text-[#1F1B16]">{a.primarySpecialty || "—"}</span>
                    <span className="mt-0.5 block whitespace-nowrap text-xs text-[#6B6259]">
                      {a.yearsOfExperience != null ? `${a.yearsOfExperience} yrs exp` : "—"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 align-middle">
                    <Badge tone={STATUS_TONE[a.status]}>{STATUS_LABELS[a.status]}</Badge>
                  </td>
                  <td className="px-3 py-3 align-middle">
                    <DocumentsSummary verified={a.documentsVerified} pending={a.documentsPending} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 align-middle text-xs text-[#6B6259]">
                    {fmtDate(a.submittedAt ?? a.createdAt)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right align-middle">
                    <Link to={`/admin/astrologers/applications/${a.id}`} className={ghostBtn}>Open</Link>
                  </td>
                </tr>
              ))}
            </Table>
          </div>

          <ul className="divide-y divide-[#EEE9E2] rounded-xl border border-[#E8E3DC] bg-white lg:hidden">
            {query.data.items.map((a) => (
              <li key={a.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <ApplicantCell item={a} />
                  </div>
                  <div className="shrink-0 whitespace-nowrap">
                    <Badge tone={STATUS_TONE[a.status]}>{STATUS_LABELS[a.status]}</Badge>
                  </div>
                </div>

                {a.profile && (
                  <div className="rounded-lg bg-[#FAF8F5] px-3 py-2">
                    <p className="mb-1 text-xs font-medium text-[#6B6259]">Public profile</p>
                    <PublicProfileCell profile={a.profile} applicationName={a.displayName || a.fullLegalName} />
                  </div>
                )}

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-[#6B6259]">Specialty</dt>
                    <dd className="mt-0.5 font-medium text-[#1F1B16]">{a.primarySpecialty || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-[#6B6259]">Experience</dt>
                    <dd className="mt-0.5 font-medium tabular-nums text-[#1F1B16]">
                      {a.yearsOfExperience != null ? `${a.yearsOfExperience} yrs` : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#6B6259]">Documents</dt>
                    <dd className="mt-0.5 tabular-nums text-[#1F1B16]">
                      {a.documentsVerified} verified ·{" "}
                      <span className={a.documentsPending > 0 ? "font-medium text-amber-800" : "text-[#6B6259]"}>
                        {a.documentsPending} pending
                      </span>
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1ECE5] pt-2.5">
                  <span className="text-xs text-[#6B6259]">Applied {fmtDate(a.submittedAt ?? a.createdAt)}</span>
                  <Link to={`/admin/astrologers/applications/${a.id}`} className={ghostBtn}>Open</Link>
                </div>
              </li>
            ))}
          </ul>

          <Pager
            page={query.data.page}
            totalPages={Math.max(1, Math.ceil(query.data.total / query.data.pageSize))}
            total={query.data.total}
            onPage={(p) => setFilter("page", String(p))}
          />
        </>
      )}
    </div>
  );
}
