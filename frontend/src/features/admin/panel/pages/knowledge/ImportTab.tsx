import { useState } from "react";
import { panelSend } from "../../api";
import { Card, Field, ghostBtn, inputClass, primaryBtn } from "../../ui";
import { CSV_COLUMNS, inBatches, readImportFile } from "@/lib/knowledgeImport";
import type { Run, Source } from "./types";

interface Problem { row: number; key: string; reason: string }
interface ImportResult { imported: number; valid: number; problems: Problem[] }

export default function ImportTab({ sources, run }: { sources: Source[]; run: Run }) {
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
