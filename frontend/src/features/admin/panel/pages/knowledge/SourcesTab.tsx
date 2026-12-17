import { useState } from "react";
import { panelSend } from "../../api";
import { Badge, Card, Field, ghostBtn, inputClass, primaryBtn } from "../../ui";
import { uniqueSlug } from "@/lib/knowledgeForm";
import type { Run, Source } from "./types";
import BookTools from "./BookTools";

const FIELDS = [
  { id: "title", label: "Title", hint: "Name of the book or collection" },
  { id: "edition", label: "Edition", hint: "Which version or translation, and its publisher" },
  { id: "licence", label: "Licence", hint: "Why you may use this text. Required before publishing" },
  { id: "url", label: "URL", hint: "A web link, if there is one" },
] as const;
type Form = Record<(typeof FIELDS)[number]["id"], string>;
const EMPTY: Form = { title: "", edition: "", licence: "", url: "" };

function SourceFields({ idPrefix, form, onChange }: { idPrefix: string; form: Form; onChange: (f: Form) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {FIELDS.map((f) => (
        <Field key={f.id} label={f.label} htmlFor={`${idPrefix}-${f.id}`} hint={f.hint}>
          <input id={`${idPrefix}-${f.id}`} className={inputClass} value={form[f.id]} onChange={(e) => onChange({ ...form, [f.id]: e.target.value })} />
        </Field>
      ))}
    </div>
  );
}

function SourceItem({ source, run }: { source: Source; run: Run }) {
  const [form, setForm] = useState<Form>({ title: source.title, edition: source.edition ?? "", licence: source.licence ?? "", url: source.url ?? "" });
  const count = source._count?.entries ?? 0;
  const remove = () => {
    const text = count > 0
      ? `Delete "${source.title}" together with its ${count} entries and their edit history? Published entries stop being used by the Guru right away. This cannot be undone.`
      : `Delete the source "${source.title}"? This cannot be undone.`;
    if (!window.confirm(text)) return;
    return run(() => panelSend("DELETE", `/knowledge/sources/${source.slug}${count > 0 ? "?withEntries=true" : ""}`));
  };
  return (
    <li className="py-3">
      <details>
        <summary className="flex cursor-pointer flex-wrap items-center gap-2">
          <span className="font-medium">{source.title}</span>
          <Badge>{source._count?.entries ?? 0} entries</Badge>
          <Badge tone={source.licence ? "good" : "warn"}>{source.licence ? "Licence recorded" : "Licence missing"}</Badge>
        </summary>
        <div className="mt-3 space-y-3">
          <SourceFields idPrefix={source.slug} form={form} onChange={setForm} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={ghostBtn} disabled={!form.title.trim()} onClick={() => run(() => panelSend("PUT", `/knowledge/sources/${source.slug}`, form))}>Save changes</button>
            <button type="button" className={ghostBtn} onClick={remove}>Delete source</button>
          </div>
          <BookTools source={source} run={run} />
        </div>
      </details>
    </li>
  );
}

export default function SourcesTab({ sources, run }: { sources: Source[]; run: Run }) {
  const [form, setForm] = useState<Form>(EMPTY);
  const [added, setAdded] = useState("");
  const add = async () => {
    const slug = uniqueSlug(form.title, sources.map((s) => s.slug));
    if (await run(() => panelSend("PUT", `/knowledge/sources/${slug}`, form))) {
      setAdded(form.title.trim());
      setForm(EMPTY);
    }
  };
  return (
    <div className="space-y-6">
      <Card title="Add a source" description="A source is where text comes from, such as one edition of a book. Add as many as you need.">
        <div className="space-y-3">
          <SourceFields idPrefix="new-source" form={form} onChange={(f) => { setForm(f); setAdded(""); }} />
          <button type="button" className={primaryBtn} disabled={!form.title.trim()} onClick={add}>Add source</button>
          {added && <p role="status" className="text-sm">Added "{added}".</p>}
        </div>
      </Card>
      <Card title="Your sources" description="Open one to edit it. Entries can be published only when their source has a licence.">
        <ul className="divide-y divide-[#EEE9E2]">{sources.map((s) => <SourceItem key={s.slug} source={s} run={run} />)}</ul>
      </Card>
    </div>
  );
}
