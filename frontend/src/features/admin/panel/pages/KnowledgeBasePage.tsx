import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { errorMessage, usePanel } from "../api";
import { QueryView } from "../QueryView";
import { ghostBtn, PageHeader, primaryBtn } from "../ui";
import AddEntryTab from "./knowledge/AddEntryTab";
import EntriesTab from "./knowledge/EntriesTab";
import ImportTab from "./knowledge/ImportTab";
import RefusedTab from "./knowledge/RefusedTab";
import SourcesTab from "./knowledge/SourcesTab";
import type { Run, Source } from "./knowledge/types";

const SECTIONS = ["Entries", "Add entry", "Sources", "Bulk import", "Refused replies"] as const;
type Section = (typeof SECTIONS)[number];

const STEPS = [
  ["1. Add", "Add a verse, story or rule. It starts as a draft the Guru cannot see."],
  ["2. Record the source", "Under Sources, say where the text is from and why you may use it (licence)."],
  ["3. Check", "A person compares the text with the source and enters their name."],
  ["4. Publish", "Only published entries are used by the AI Guru."],
];

export default function KnowledgeBasePage() {
  const [section, setSection] = useState<Section>("Entries");
  const [msg, setMsg] = useState<string | null>(null);
  const qc = useQueryClient();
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
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader title="Knowledge Base" subtitle="The library of verses, stories and astrology rules the AI Guru is allowed to use." />
      <ol className="grid gap-2 text-sm sm:grid-cols-4" aria-label="How it works">
        {STEPS.map(([name, text]) => (
          <li key={name} className="rounded-xl border border-[#E8E3DC] bg-white p-3">
            <p className="font-medium">{name}</p>
            <p className="text-[#6B6259]">{text}</p>
          </li>
        ))}
      </ol>
      <nav className="flex flex-wrap gap-2" aria-label="Knowledge Base sections">
        {SECTIONS.map((s) => (
          <button key={s} type="button" aria-current={s === section ? "page" : undefined} className={s === section ? primaryBtn : ghostBtn} onClick={() => { setSection(s); setMsg(null); }}>{s}</button>
        ))}
      </nav>
      {msg && <p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-900">{msg}</p>}
      <QueryView q={sources}>
        {(list) => (
          <>
            {section === "Entries" && <EntriesTab sources={list} themes={themes.data ?? []} run={run} />}
            {section === "Add entry" && <AddEntryTab sources={list} themes={themes.data ?? []} run={run} onShowDrafts={() => setSection("Entries")} />}
            {section === "Sources" && <SourcesTab sources={list} run={run} />}
            {section === "Bulk import" && <ImportTab sources={list} run={run} />}
            {section === "Refused replies" && <RefusedTab />}
          </>
        )}
      </QueryView>
    </div>
  );
}
