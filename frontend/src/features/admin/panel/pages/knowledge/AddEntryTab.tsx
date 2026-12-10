import { useState } from "react";
import { panelSend } from "../../api";
import { Card, Field, ghostBtn, inputClass, primaryBtn } from "../../ui";
import { APPLIES_TO, HOUSES, buildCitation, buildFactKey, suggestKey, type AppliesTo } from "@/lib/knowledgeForm";
import ThemePicker from "./ThemePicker";
import { TYPE_LABELS, type Run, type Source } from "./types";

const EMPTY = { title: "", work: "Bhagavad Gita", chapter: "", verse: "", originalText: "", transliteration: "", en: "", hi: "", note: "", key: "", value: "", house: "" };

const MEANING_LABEL: Record<string, string> = {
  PASSAGE: "Meaning (English)", STORY: "The story, told simply (English)", ASTRO_RULE: "What it traditionally means (English)",
  MANTRA: "Meaning (English)", REMEDY: "The practice and any caution (English)",
};

interface Props { sources: Source[]; themes: string[]; run: Run; onShowDrafts: () => void }

/** Adds one entry by hand. Only the fields of the chosen type are shown, and the result is always a draft. */
export default function AddEntryTab({ sources, themes, run, onShowDrafts }: Props) {
  const [type, setType] = useState("PASSAGE");
  const [source, setSource] = useState("");
  const [kind, setKind] = useState<AppliesTo | "">("");
  const [picked, setPicked] = useState<string[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [saved, setSaved] = useState("");
  const [unique, setUnique] = useState(() => Date.now().toString(36));
  const set = (k: keyof typeof EMPTY, v: string) => { setForm((f) => ({ ...f, [k]: v })); setSaved(""); };

  const isVerse = type === "PASSAGE";
  const isRule = type === "ASTRO_RULE";
  const factKey = isRule ? buildFactKey(kind, form.value, form.house) : "";
  const applies = APPLIES_TO.find((a) => a.id === kind);
  const citation = isVerse ? buildCitation(form.work, form.chapter, form.verse) : "";
  const ruleTitle = factKey ? `${applies?.label}: ${form.value}${kind === "house" ? `, house ${form.house}` : ""}` : "";
  const title = isVerse ? citation : isRule ? ruleTitle : form.title.trim();
  const suggested = suggestKey(type, { ...form, factKey }, unique);
  const key = form.key.trim() || suggested;

  const missing = [
    !source && "a source",
    isVerse && !citation && "book, chapter and verse",
    isVerse && !form.originalText.trim() && "the original text",
    isRule && !factKey && "what the rule applies to",
    !isVerse && !isRule && !form.title.trim() && "a title",
    !form.en.trim() && "the English text",
  ].filter(Boolean);

  const chooseType = (next: string) => { setType(next); setForm(EMPTY); setKind(""); setPicked([]); setSaved(""); };

  const save = async () => {
    const ok = await run(() => panelSend("POST", "/knowledge/entries", {
      key, type, sourceSlug: source, title, citation, originalText: form.originalText, transliteration: form.transliteration,
      meanings: { en: form.en, hi: form.hi }, note: form.note, themes: isRule ? [] : picked, factKey: factKey || null,
    }));
    if (!ok) return;
    setSaved(title);
    // The source, type, book and chapter are kept, so the next entry of the same kind is quick to add.
    setForm({ ...EMPTY, work: form.work, chapter: form.chapter });
    setPicked([]);
    setUnique(Date.now().toString(36));
  };

  const input = (k: keyof typeof EMPTY, text: string, opts: { long?: boolean; hint?: string; placeholder?: string } = {}) => (
    <Field label={text} htmlFor={`new-${k}`} hint={opts.hint}>
      {opts.long
        ? <textarea id={`new-${k}`} rows={3} className={`${inputClass} h-auto`} placeholder={opts.placeholder} value={form[k]} onChange={(e) => set(k, e.target.value)} />
        : <input id={`new-${k}`} className={inputClass} placeholder={opts.placeholder} value={form[k]} onChange={(e) => set(k, e.target.value)} />}
    </Field>
  );
  const select = (id: string, text: string, value: string, options: readonly (readonly [string, string])[], onChange: (v: string) => void, hint?: string) => (
    <Field label={text} htmlFor={id} hint={hint}>
      <select id={id} className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose…</option>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </Field>
  );
  const valueLabel = kind === "nakshatra" ? "Nakshatra" : kind === "dasha" || kind === "antardasha" || kind === "house" ? "Planet" : "Sign";

  return (
    <Card title="Add an entry" description="It is saved as a draft. The AI Guru cannot see it until it is published.">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Type of entry">
          {Object.entries(TYPE_LABELS).map(([id, text]) => (
            <button key={id} type="button" role="radio" aria-checked={type === id} className={type === id ? primaryBtn : ghostBtn} onClick={() => chooseType(id)}>{text}</button>
          ))}
        </div>
        {select("new-entry-source", "Source", source, sources.map((s) => [s.slug, s.title] as const), (v) => { setSource(v); setSaved(""); }, "Not listed? Add it in the Sources section.")}

        {isVerse && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              {input("work", "Book", { hint: "The Guru quotes only Bhagavad Gita verses" })}
              {input("chapter", "Chapter", { placeholder: "2" })}
              {input("verse", "Verse", { placeholder: "47" })}
            </div>
            {citation && <p className="text-sm text-[#6B6259]">Citation: {citation}</p>}
            {input("originalText", "Original text (Sanskrit)", { long: true })}
            {input("transliteration", "Transliteration", { long: true })}
          </>
        )}
        {isRule && (
          <div className="grid gap-3 sm:grid-cols-3">
            {select("new-kind", "Applies to", kind, APPLIES_TO.map((a) => [a.id, a.label] as const), (v) => { setKind(v as AppliesTo | ""); setForm((f) => ({ ...f, value: "", house: "" })); setSaved(""); })}
            {applies && select("new-value", valueLabel, form.value, applies.values.map((v) => [v, v] as const), (v) => set("value", v))}
            {kind === "house" && select("new-house", "House", form.house, HOUSES.map((h) => [h, h] as const), (v) => set("house", v))}
          </div>
        )}
        {!isVerse && !isRule && input("title", "Title")}
        {type === "MANTRA" && (
          <>
            {input("originalText", "Mantra text", { long: true })}
            {input("transliteration", "Transliteration", { long: true })}
          </>
        )}

        {input("en", MEANING_LABEL[type], { long: true, hint: isRule ? "Write it as a tradition (\"is traditionally linked with…\"), not as a promise" : undefined })}
        {input("hi", "The same in Hindi (optional)", { long: true })}
        {input("note", type === "STORY" ? "Lesson" : "Note or context (optional)", { long: true })}
        {!isRule && (
          <>
            <ThemePicker themes={themes} selected={picked} onChange={setPicked} />
            <p className="text-xs text-[#6B6259]">If you pick none, themes are guessed from the English text.</p>
          </>
        )}
        <details className="text-sm">
          <summary className="cursor-pointer">Advanced: internal ID (key)</summary>
          <div className="mt-2 max-w-sm">{input("key", "Key", { placeholder: suggested, hint: "Filled in automatically. Lower-case letters, numbers and hyphens" })}</div>
        </details>

        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={primaryBtn} disabled={missing.length > 0 || !key} onClick={save}>Save as draft</button>
          {missing.length > 0 && <span className="text-sm text-[#6B6259]">Still needed: {missing.join(", ")}.</span>}
        </div>
        {saved && (
          <p role="status" className="flex flex-wrap items-center gap-3 text-sm">
            Saved "{saved}" as a draft. You can add another.
            <button type="button" className={ghostBtn} onClick={onShowDrafts}>View drafts</button>
          </p>
        )}
      </div>
    </Card>
  );
}
