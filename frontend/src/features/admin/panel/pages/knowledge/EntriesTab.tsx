import { useState } from "react";
import { panelSend, usePanel } from "../../api";
import { QueryView } from "../../QueryView";
import { Card, Empty, Field, ghostBtn, inputClass, Pager, primaryBtn } from "../../ui";
import EntryRow from "./EntryRow";
import { TYPE_LABELS, label, type Entry, type Run, type Source, type Status } from "./types";

interface Entries { items: Entry[]; total: number; page: number }
const TABS: Status[] = ["DRAFT", "REVIEWED", "PUBLISHED"];

export default function EntriesTab({ sources, themes, run }: { sources: Source[]; themes: string[]; run: Run }) {
  const [status, setStatus] = useState<Status>("DRAFT");
  const [page, setPage] = useState(1);
  const [reviewer, setReviewer] = useState("");
  const [type, setType] = useState("");
  const [source, setSource] = useState("");
  const [find, setFind] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState<{ text: string; held: { key: string; reason: string }[] } | null>(null);
  const entries = usePanel<Entries>(`/knowledge/entries?${new URLSearchParams({ status, page: String(page), source, type, q: find })}`);
  // A selection never outlives the list it was made on, so nothing hidden can be published.
  const reset = () => { setPage(1); setSelected([]); setNote(null); };
  const bulk = async (next: Status) => {
    const count = selected.length;
    if (next === "PUBLISHED" && !window.confirm(`Publish ${count} entries as checked by ${reviewer.trim()}?`)) return;
    await run(async () => {
      const data = await panelSend<{ changed: number; held: { key: string; reason: string }[] }>("POST", "/knowledge/entries/bulk-status", { ids: selected, status: next, reviewedBy: reviewer.trim() });
      setNote({ text: `${data.changed} of ${count} entries changed.`, held: data.held });
      setSelected([]);
    });
  };
  const makeVectors = () => run(async () => {
    const r = await panelSend<{ enabled: boolean; created: number; remaining: number }>("POST", "/knowledge/vectors");
    setNote({ text: r.enabled ? `${r.created} entries prepared for search by meaning, ${r.remaining} published entries still waiting.` : "Search by meaning is switched off on the server (KB_EMBEDDINGS).", held: [] });
  });
  return (
    <div className="space-y-4">
      <Field label="Reviewer name" htmlFor="kb-reviewer" hint="The person who checked the text. Needed to review or publish.">
        <input id="kb-reviewer" className={`${inputClass} max-w-sm`} value={reviewer} onChange={(e) => setReviewer(e.target.value)} />
      </Field>
      <div className="flex gap-2" role="tablist">
        {TABS.map((s) => (
          <button key={s} role="tab" aria-selected={s === status} type="button" className={s === status ? primaryBtn : ghostBtn} onClick={() => { setStatus(s); reset(); }}>{label(s)}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Filter by source" htmlFor="kb-source">
          <select id="kb-source" className={inputClass} value={source} onChange={(e) => { setSource(e.target.value); reset(); }}>
            <option value="">All sources</option>
            {sources.map((s) => <option key={s.slug} value={s.slug}>{s.title}</option>)}
          </select>
        </Field>
        <Field label="Filter by type" htmlFor="kb-type">
          <select id="kb-type" className={inputClass} value={type} onChange={(e) => { setType(e.target.value); reset(); }}>
            <option value="">All types</option>
            {Object.entries(TYPE_LABELS).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
          </select>
        </Field>
        <Field label="Search by verse reference or ID" htmlFor="kb-find" hint="For one chapter type: Chapter 2,">
          <input id="kb-find" className={inputClass} value={find} onChange={(e) => { setFind(e.target.value); reset(); }} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={ghostBtn} disabled={!entries.data?.items.length} onClick={() => setSelected(entries.data?.items.map((e) => e.id) ?? [])}>Select all on this page</button>
        <button type="button" className={ghostBtn} disabled={!selected.length} onClick={() => setSelected([])}>Clear</button>
        <span className="text-sm text-[#6B6259]">{selected.length} selected</span>
        {status === "DRAFT" && <button type="button" className={ghostBtn} disabled={!selected.length || !reviewer.trim()} onClick={() => bulk("REVIEWED")}>Mark selected reviewed</button>}
        {status !== "PUBLISHED" && <button type="button" className={primaryBtn} disabled={!selected.length || !reviewer.trim()} onClick={() => bulk("PUBLISHED")}>Publish selected</button>}
        {status !== "DRAFT" && <button type="button" className={ghostBtn} disabled={!selected.length} onClick={() => bulk("DRAFT")}>Selected back to draft</button>}
        {status === "PUBLISHED" && <button type="button" className={ghostBtn} onClick={makeVectors}>Retry search by meaning</button>}
      </div>
      {status === "PUBLISHED" && <p className="text-xs text-[#6B6259]">Publishing already prepares each entry so the Guru can find it by meaning (a "search vector"). Use Retry only if that failed; it costs a very small amount of AI credit.</p>}
      {note && (
        <div role="status" className="text-sm">
          <p>{note.text}</p>
          {note.held.map((h) => <p key={h.key} className="text-[#8A2B0A]">{h.key}: {h.reason}</p>)}
        </div>
      )}
      <QueryView q={entries}>
        {(d) => (
          <Card>
            {d.items.length === 0 ? <Empty title="No entries here" /> : (
              <ul className="divide-y divide-[#EEE9E2]">
                {d.items.map((e) => <EntryRow key={`${e.id}-${e.status}`} entry={e} themes={themes} reviewer={reviewer.trim()} run={run}
                  selected={selected.includes(e.id)} onSelect={(on) => setSelected((s) => (on ? [...s, e.id] : s.filter((i) => i !== e.id)))} />)}
              </ul>
            )}
            {d.total > 50 && <Pager page={d.page} totalPages={Math.ceil(d.total / 50)} total={d.total} onPage={(p) => { setPage(p); setSelected([]); }} />}
          </Card>
        )}
      </QueryView>
    </div>
  );
}
