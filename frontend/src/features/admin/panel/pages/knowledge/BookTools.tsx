import { useState } from "react";
import { panelGet, panelSend } from "../../api";
import { Field, ghostBtn, inputClass, primaryBtn } from "../../ui";
import type { Entry, Run, Source } from "./types";
import { readPdf } from "@/lib/pdfText";

interface Split {
  total: number;
  imported: number;
  skipped?: number;
  withOriginal: number;
  chapters: { chapter: number; verses: number; missing: number[] }[];
  samples?: { chapter: number; verse: number; translation: string; originalText: string | null }[];
}

/** Import, label, check and publish a whole book for one source. */
export default function BookTools({ source, run }: { source: Source; run: Run }) {
  const [text, setText] = useState("");
  const [pdf, setPdf] = useState<string | null>(null);
  const [keepSanskrit, setKeepSanskrit] = useState(false);
  const [split, setSplit] = useState<Split | null>(null);
  const [samples, setSamples] = useState<Entry[]>([]);
  const [reviewer, setReviewer] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const path = `/knowledge/books/${source.slug}`;

  const task = async (action: () => Promise<unknown>) => {
    setBusy(true);
    await run(action);
    setBusy(false);
  };

  const preview = async (content: string) => {
    setText(content);
    setSplit(await panelSend<Split>("POST", `${path}/import`, { text: content, dryRun: true }));
  };

  // Sanskrit read from a PDF is often scrambled by its fonts, so it is left out unless the admin keeps it.
  const fromPdf = (content: string, keep: boolean) => (keep ? content : content.replace(/^.*[\u0900-\u097F].*$/gm, ""));

  const pick = (file: File | undefined) => {
    setSplit(null);
    setMessage("");
    setText("");
    setPdf(null);
    if (file) void task(async () => {
      if (!/\.pdf$/i.test(file.name)) return preview(await file.text());
      setMessage("Reading the PDF…");
      const content = await readPdf(file).finally(() => setMessage(""));
      setPdf(content);
      await preview(fromPdf(content, keepSanskrit));
    });
  };

  const changeSanskrit = (keep: boolean) => {
    setKeepSanskrit(keep);
    if (pdf) void task(() => preview(fromPdf(pdf, keep)));
  };

  const importBook = () => task(async () => {
    const result = await panelSend<Split>("POST", `${path}/import`, { text, dryRun: false });
    setMessage(`${result.imported} verses imported as drafts, ${result.skipped ?? 0} left as they were.`);
    setSplit(null);
  });

  // The server labels a few verses per call, so this repeats until none are left or the model stops answering.
  const label = () => task(async () => {
    let total = 0;
    for (;;) {
      const { done, remaining } = await panelSend<{ done: number; remaining: number }>("POST", `${path}/enrich`, {});
      total += done;
      setMessage(total || remaining ? `${total} verses labelled, ${remaining} to go.` : "Nothing to label. Import a book first with “Import as drafts”.");
      if (!remaining || !done) break;
    }
  });

  const publish = () => task(async () => {
    const { changed, held, gaps } = await panelSend<{ changed: number; held: { key: string; reason: string }[]; gaps?: string[] }>("POST", `${path}/publish`, { reviewedBy: reviewer });
    const missing = gaps?.length ? ` Verses missing from this book: ${gaps.slice(0, 8).join(", ")}${gaps.length > 8 ? ` and ${gaps.length - 8} more` : ""}.` : "";
    let remaining = Infinity;
    for (;;) {
      const vectors = await panelSend<{ enabled: boolean; created: number; remaining: number }>("POST", "/knowledge/vectors", {});
      if (!vectors.enabled) {
        setMessage(`${changed} published, ${held.length} held back. No search vectors: search by meaning is off on the server (KB_EMBEDDINGS and OPENROUTER_API_KEY), so unlabelled verses cannot be found yet.${missing}`);
        break;
      }
      remaining = vectors.remaining ?? 0;
      setMessage(`${changed} published, ${held.length} held back${held.length ? ` (first: ${held[0].key}, ${held[0].reason})` : ""}. ${remaining} waiting for a search vector.${missing}`);
      if (!remaining || !vectors.created) break;
    }
  });

  return (
    <div className="space-y-3 border-t border-[#EEE9E2] pt-3">
      <p className="text-sm font-medium">Whole book</p>
      <Field label="1. Book file" htmlFor={`${source.slug}-book`} hint="PDF with selectable text, plain text or HTML. Verses start with “1.” or end with “(1)”">
        <input id={`${source.slug}-book`} type="file" accept=".pdf,.txt,.html,.htm" className="text-sm" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} />
      </Field>
      {pdf && /[\u0900-\u097F]/.test(pdf) && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={keepSanskrit} disabled={busy} onChange={(e) => changeSanskrit(e.target.checked)} />
          Keep the Sanskrit read from this PDF (tick only if it looks right below)
        </label>
      )}
      {split && (
        <div className="space-y-1 text-sm">
          <p>{split.total} verses found, {split.withOriginal} with original text.</p>
          <ul className="max-h-32 overflow-auto">
            {split.chapters.map((c) => <li key={c.chapter}>Chapter {c.chapter}: {c.verses}{c.missing.length ? `, missing ${c.missing.join(", ")}` : ""}</li>)}
          </ul>
          {split.samples?.map((s) => (
            <p key={`${s.chapter}.${s.verse}`} className="text-[#6B635A]">
              {s.chapter}.{s.verse} {s.translation.slice(0, 200)}
              {s.originalText && <span className="block whitespace-pre-line">{s.originalText.slice(0, 200)}</span>}
            </p>
          ))}
          <button type="button" className={primaryBtn} disabled={busy} onClick={importBook}>Import as drafts</button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={ghostBtn} disabled={busy} onClick={label}>2. Label verses (optional)</button>
        <button type="button" className={ghostBtn} disabled={busy} onClick={() => task(async () => setSamples(await panelGet<Entry[]>(`${path}/sample`)))}>3. Show 20 random entries</button>
      </div>
      {samples.length > 0 && (
        <ul className="max-h-64 space-y-2 overflow-auto text-sm">
          {samples.map((e) => (
            <li key={e.id}>
              <span className="font-medium">{e.citation ?? e.title}</span> {e.meanings.en}
              <span className="block text-[#6B635A]">{e.themes.join(", ")}{e.situations?.length ? ` · ${e.situations.join("; ")}` : ""}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Your name" htmlFor={`${source.slug}-reviewer`}>
          <input id={`${source.slug}-reviewer`} className={inputClass} value={reviewer} onChange={(e) => setReviewer(e.target.value)} />
        </Field>
        <button type="button" className={primaryBtn} disabled={busy || !reviewer.trim() || !source.licence} onClick={publish}>4. Publish book</button>
        <button type="button" className={ghostBtn} disabled={busy} onClick={() => task(async () => {
          const { changed } = await panelSend<{ changed: number }>("POST", `${path}/unpublish`, {});
          setMessage(`${changed} entries are drafts again.`);
        })}>Unpublish book</button>
      </div>
      {!source.licence && <p className="text-sm text-[#8A2B0A]">Record the licence above before publishing.</p>}
      {message && <p role="status" className="text-sm">{message}</p>}
    </div>
  );
}
