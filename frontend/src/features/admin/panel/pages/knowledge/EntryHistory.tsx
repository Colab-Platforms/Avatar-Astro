import { useState } from "react";
import { usePanel } from "../../api";
import { QueryView } from "../../QueryView";
import { fmtDate, ghostBtn } from "../../ui";

interface Revision { id: string; createdAt: string; snapshot: { title?: string; originalText?: string | null; meanings?: Record<string, string>; status?: string; reviewedBy?: string | null } }

function Revisions({ id }: { id: string }) {
  const q = usePanel<Revision[]>(`/knowledge/entries/${id}/revisions`);
  return (
    <QueryView q={q}>
      {(list) => list.length === 0 ? <p className="text-sm text-[#6B6259]">This entry has not been edited.</p> : (
        <ul className="space-y-2 text-sm">
          {list.map((r) => (
            <li key={r.id} className="rounded-lg border border-[#EEE9E2] p-2">
              <p className="text-xs text-[#6B6259]">Replaced on {fmtDate(r.createdAt)} · was {r.snapshot.status?.toLowerCase()}{r.snapshot.reviewedBy ? ` by ${r.snapshot.reviewedBy}` : ""}</p>
              <p className="font-medium">{r.snapshot.title}</p>
              {r.snapshot.originalText && <p>{r.snapshot.originalText}</p>}
              <p>{r.snapshot.meanings?.en}</p>
            </li>
          ))}
        </ul>
      )}
    </QueryView>
  );
}

/** Earlier wordings of an entry, loaded only when asked for. */
export default function EntryHistory({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2">
      <button type="button" className={ghostBtn} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Hide history" : "History"}</button>
      {open && <Revisions id={id} />}
    </div>
  );
}
