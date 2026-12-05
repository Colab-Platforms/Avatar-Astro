import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { errorMessage, panelSend, usePanel } from "../api";
import { QueryView } from "../QueryView";
import { Badge, Card, Empty, Field, ghostBtn, inputClass, PageHeader, Pager, primaryBtn } from "../ui";
import { CSV_COLUMNS, inBatches, readImportFile } from "@/lib/knowledgeImport";

type Status = "DRAFT" | "REVIEWED" | "PUBLISHED";
interface Source { slug: string; title: string; edition: string | null; licence: string | null; url: string | null }
interface Entry {
  id: string; key: string; type: string; title: string; citation: string | null; originalText: string | null; transliteration: string | null;
  meanings: Record<string, string>; note: string | null; themes: string[]; factKey: string | null; status: Status; reviewedBy: string | null; source: Source;
}
interface Entries { items: Entry[]; total: number; page: number }

const TABS: Status[] = ["DRAFT", "REVIEWED", "PUBLISHED"];
const label = (s: string) => s[0] + s.slice(1).toLowerCase();
type Run = (action: () => Promise<unknown>) => Promise<boolean>;

function SourceRow({ source, run }: { source: Source; run: Run }) {
  const [form, setForm] = useState({ title: source.title, edition: source.edition ?? "", licence: source.licence ?? "", url: source.url ?? "" });
  return (
    <li className="space-y-2 py-3">
      <div className="grid gap-2 sm:grid-cols-2">
        {(["title", "edition", "licence", "url"] as const).map((k) => (
          <Field key={k} label={k === "url" ? "URL" : label(k.toUpperCase())} htmlFor={`${source.slug}-${k}`}>
            <input id={`${source.slug}-${k}`} className={inputClass} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
          </Field>
        ))}
      </div>
      <button type="button" className={ghostBtn} onClick={() => run(() => panelSend("PUT", `/knowledge/sources/${source.slug}`, form))}>Save source</button>
    </li>
  );
}

interface Problem { row: number; key: string; reason: string }
interface ImportResult { imported: number; valid: number; problems: Problem[] }

function ImportCard({ sources, run }: { sources: Source[]; run: Run }) {
  const [slug, setSlug] = useState("");
  const [rows, setRows] = useState<object[] | null>(null);
  const [report, setReport] = useState<{ text: string; problems: Problem[] } | null>(null);
  const [busy, setBusy] = useState(false);
  // A dry run checks the file; importing sends the same parts again and saves them.
  const send = async (dryRun: boolean) => {
    if (!rows) return;
    setBusy(true);
    await run(async () => {
      let offset = 0;
      let count = 0;
      const problems: Problem[] = [];
      for (const entries of inBatches(rows)) {
        const data = await panelSend<ImportResult>("POST", "/knowledge/import", { sourceSlug: slug, entries, dryRun });
        count += dryRun ? data.valid : data.imported;
        problems.push(...data.problems.map((p) => ({ ...p, row: p.row + offset })));
        offset += entries.length;
      }
      setReport({ text: dryRun ? `${count} of ${rows.length} rows can be imported.` : `${count} entries imported as drafts.`, problems });
      if (!dryRun) setRows(null);
    });
    setBusy(false);
  };
  const pick = (file: File | undefined) => {
    setReport(null);
    setRows(null);
    if (file) void run(async () => setRows(readImportFile(file.name, await file.text())));
  };
  return (
    <Card title="Bulk import" description={`Upload a JSON list, or a CSV with these columns: ${CSV_COLUMNS.join(", ")}. Separate themes with a semicolon. Everything arrives as a draft.`}>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Source" htmlFor="kb-import-source">
          <select id="kb-import-source" className={inputClass} value={slug} onChange={(e) => { setSlug(e.target.value); setReport(null); }}>
            <option value="">Choose a source</option>
            {sources.map((s) => <option key={s.slug} value={s.slug}>{s.title}</option>)}
          </select>
        </Field>
        <Field label="File" htmlFor="kb-import-file">
          <input id="kb-import-file" type="file" accept=".csv,.json" className="text-sm" onChange={(e) => pick(e.target.files?.[0])} />
        </Field>
        <button type="button" className={ghostBtn} disabled={!slug || !rows || busy} onClick={() => send(true)}>Check file</button>
        <button type="button" className={primaryBtn} disabled={!slug || !rows || busy} onClick={() => send(false)}>Import as drafts</button>
      </div>
      {report && (
        <div role="status" className="mt-3 space-y-1 text-sm">
          <p>{report.text}</p>
          {report.problems.length > 0 && (
            <ul className="max-h-48 overflow-auto text-[#8A2B0A]">
              {report.problems.map((p) => <li key={`${p.row}-${p.key}`}>Row {p.row} {p.key}: {p.reason}</li>)}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}

function EntryRow({ entry, themes, reviewer, run, selected, onSelect }: { entry: Entry; themes: string[]; reviewer: string; run: Run; selected: boolean; onSelect: (on: boolean) => void }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => ({
    title: entry.title, citation: entry.citation ?? "", originalText: entry.originalText ?? "", transliteration: entry.transliteration ?? "",
    en: entry.meanings.en ?? "", hi: entry.meanings.hi ?? "", note: entry.note ?? "", themes: entry.themes,
  }));
  const setStatus = (status: Status) => run(() => panelSend("PATCH", `/knowledge/entries/${entry.id}/status`, { status, reviewedBy: reviewer }));
  const save = async () => {
    const { en, hi, ...rest } = form;
    const ok = await run(() => panelSend("PUT", `/knowledge/entries/${entry.id}`, {
      ...rest, key: entry.key, type: entry.type, factKey: entry.factKey, sourceSlug: entry.source.slug,
      meanings: { ...entry.meanings, en, hi },
    }));
    if (ok) setEditing(false);
  };
  const input = (k: "title" | "citation" | "originalText" | "transliteration" | "en" | "hi" | "note", text: string, long = false) => (
    <Field label={text} htmlFor={`${entry.id}-${k}`}>
      {long
        ? <textarea id={`${entry.id}-${k}`} rows={3} className={`${inputClass} h-auto`} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
        : <input id={`${entry.id}-${k}`} className={inputClass} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />}
    </Field>
  );
  return (
    <li className="space-y-3 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 font-medium">
          <input type="checkbox" checked={selected} onChange={(e) => onSelect(e.target.checked)} />
          {entry.title}
        </label>
        <div className="flex items-center gap-2">
          <Badge>{label(entry.type)}</Badge>
          <Badge tone={entry.status === "PUBLISHED" ? "good" : "warn"}>{label(entry.status)}{entry.reviewedBy ? ` by ${entry.reviewedBy}` : ""}</Badge>
        </div>
      </div>
      <p className="text-xs text-[#6B6259]">{entry.key} · Source: {entry.source.title} · Licence: {entry.source.licence ?? "not recorded"}</p>
      {editing ? (
        <div className="space-y-2">
          {input("title", "Title")}
          {input("citation", "Citation")}
          {input("originalText", "Original text", true)}
          {input("transliteration", "Transliteration", true)}
          {input("en", "Meaning (English)", true)}
          {input("hi", "Meaning (Hindi)", true)}
          {input("note", "Context or lesson", true)}
          <fieldset className="flex flex-wrap gap-3 text-sm">
            <legend className="mb-1 font-medium">Themes</legend>
            {themes.map((t) => (
              <label key={t} className="flex items-center gap-1">
                <input type="checkbox" checked={form.themes.includes(t)} onChange={(e) => setForm({ ...form, themes: e.target.checked ? [...form.themes, t] : form.themes.filter((x) => x !== t) })} />
                {t}
              </label>
            ))}
          </fieldset>
          <p className="text-xs text-[#6B6259]">Saving returns the entry to draft.</p>
        </div>
      ) : (
        <div className="space-y-1 rounded-lg bg-[#F7F4EF] px-3 py-2 text-sm">
          {entry.originalText && <p className="whitespace-pre-wrap">{entry.originalText}</p>}
          {entry.transliteration && <p className="whitespace-pre-wrap italic">{entry.transliteration}</p>}
          {Object.entries(entry.meanings).map(([lang, text]) => <p key={lang}><span className="text-xs uppercase text-[#6B6259]">{lang}</span> {text}</p>)}
          {entry.note && <p className="text-[#6B6259]">{entry.note}</p>}
          <p className="text-xs text-[#6B6259]">Themes: {entry.themes.join(", ") || "none (this entry will never be found)"}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {editing ? (
          <>
            <button type="button" className={primaryBtn} onClick={save}>Save</button>
            <button type="button" className={ghostBtn} onClick={() => setEditing(false)}>Cancel</button>
          </>
        ) : (
          <>
            <button type="button" className={ghostBtn} onClick={() => setEditing(true)}>Edit</button>
            {entry.status === "DRAFT" && <button type="button" className={ghostBtn} disabled={!reviewer} onClick={() => setStatus("REVIEWED")}>Mark reviewed</button>}
            {entry.status !== "PUBLISHED" && <button type="button" className={primaryBtn} disabled={!reviewer} onClick={() => setStatus("PUBLISHED")}>Publish</button>}
            {entry.status !== "DRAFT" && <button type="button" className={ghostBtn} onClick={() => setStatus("DRAFT")}>Back to draft</button>}
          </>
        )}
      </div>
    </li>
  );
}

export default function KnowledgeBasePage() {
  const [status, setStatus] = useState<Status>("DRAFT");
  const [page, setPage] = useState(1);
  const [reviewer, setReviewer] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const qc = useQueryClient();
  const [source, setSource] = useState("");
  const [find, setFind] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState<{ text: string; held: { key: string; reason: string }[] } | null>(null);
  const entries = usePanel<Entries>(`/knowledge/entries?${new URLSearchParams({ status, page: String(page), source, q: find })}`);
  // A selection never outlives the list it was made on, so nothing hidden can be published.
  const reset = () => { setPage(1); setSelected([]); setNote(null); };
  const sources = usePanel<Source[]>("/knowledge/sources");
  const themes = usePanel<string[]>("/knowledge/themes");
  const run: Run = async (action) => {
    try {
      await action();
      setMsg(null);
      await qc.invalidateQueries({ queryKey: ["admin-panel"] });
      return true;
    } catch (e) {
      setMsg(errorMessage(e));
      return false;
    }
  };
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
    setNote({ text: r.enabled ? `${r.created} search vectors created, ${r.remaining} published entries still without one.` : "Search by meaning is switched off on the server (KB_EMBEDDINGS).", held: [] });
  });
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Knowledge Base" subtitle="Verses and stories the guide may use. Only published entries are used; check the text against its source before publishing." />
      {msg && <p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-900">{msg}</p>}
      <Card title="Sources" description="A source needs a licence before its entries can be published.">
        <QueryView q={sources}>
          {(list) => <ul className="divide-y divide-[#EEE9E2]">{list.map((s) => <SourceRow key={s.slug} source={s} run={run} />)}</ul>}
        </QueryView>
      </Card>
      <ImportCard sources={sources.data ?? []} run={run} />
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
            {(sources.data ?? []).map((s) => <option key={s.slug} value={s.slug}>{s.title}</option>)}
          </select>
        </Field>
        <Field label="Find by citation or key" htmlFor="kb-find" hint="For one chapter type: Chapter 2,">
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
        {status === "PUBLISHED" && <button type="button" className={ghostBtn} onClick={makeVectors}>Create search vectors</button>}
      </div>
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
                {d.items.map((e) => <EntryRow key={`${e.id}-${e.status}`} entry={e} themes={themes.data ?? []} reviewer={reviewer.trim()} run={run}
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
