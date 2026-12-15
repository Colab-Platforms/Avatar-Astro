import { useState } from "react";
import { panelSend } from "../../api";
import { Badge, Field, ghostBtn, inputClass, primaryBtn } from "../../ui";
import { describeFactKey } from "@/lib/knowledgeForm";
import EntryHistory from "./EntryHistory";
import ThemePicker from "./ThemePicker";
import { label, type Entry, type Run, type Status } from "./types";

export default function EntryRow({ entry, themes, reviewer, run, selected, onSelect }: { entry: Entry; themes: string[]; reviewer: string; run: Run; selected: boolean; onSelect: (on: boolean) => void }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => ({
    title: entry.title, citation: entry.citation ?? "", originalText: entry.originalText ?? "", transliteration: entry.transliteration ?? "",
    en: entry.meanings.en ?? "", hi: entry.meanings.hi ?? "", note: entry.note ?? "", themes: entry.themes,
  }));
  const setStatus = (status: Status) => run(() => panelSend("PATCH", `/knowledge/entries/${entry.id}/status`, { status, reviewedBy: reviewer }));
  const remove = () => {
    const live = entry.status === "PUBLISHED" ? " It is published, so the Guru will stop using it right away." : "";
    if (!window.confirm(`Delete "${entry.title}" (${entry.key}) and its edit history? This cannot be undone.${live}`)) return;
    return run(() => panelSend("DELETE", `/knowledge/entries/${entry.id}`));
  };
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
      <p className="text-xs text-[#6B6259]">Key: {entry.key} · Source: {entry.source.title} · Licence: {entry.source.licence ?? "not recorded"}</p>
      {entry.factKey && <p className="text-sm">Applies to: {describeFactKey(entry.factKey)}</p>}
      {editing ? (
        <div className="space-y-2">
          {input("title", "Title")}
          {input("citation", "Citation")}
          {input("originalText", "Original text", true)}
          {input("transliteration", "Transliteration", true)}
          {input("en", "Meaning (English)", true)}
          {input("hi", "Meaning (Hindi)", true)}
          {input("note", "Context or lesson", true)}
          <ThemePicker themes={themes} selected={form.themes} onChange={(next) => setForm({ ...form, themes: next })} />
          <p className="text-xs text-[#6B6259]">Saving returns the entry to draft.</p>
        </div>
      ) : (
        <div className="space-y-1 rounded-lg bg-[#F7F4EF] px-3 py-2 text-sm">
          {entry.originalText && <p className="whitespace-pre-wrap">{entry.originalText}</p>}
          {entry.transliteration && <p className="whitespace-pre-wrap italic">{entry.transliteration}</p>}
          {Object.entries(entry.meanings).map(([lang, text]) => <p key={lang}><span className="text-xs uppercase text-[#6B6259]">{lang}</span> {text}</p>)}
          {entry.note && <p className="text-[#6B6259]">{entry.note}</p>}
          {entry.type !== "ASTRO_RULE" && <p className="text-xs text-[#6B6259]">Themes: {entry.themes.join(", ") || (entry.type === "PASSAGE" ? "none (found by meaning only)" : "none (this entry will never be found)")}</p>}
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
            <button type="button" className={ghostBtn} onClick={remove}>Delete</button>
          </>
        )}
      </div>
      <EntryHistory id={entry.id} />
    </li>
  );
}
