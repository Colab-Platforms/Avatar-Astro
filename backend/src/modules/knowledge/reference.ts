/** Published Gita passages for "chapter.verse" references, in the order asked. An imported book is preferred to an early draft. */
export function referencedEntries<T extends { type: string; citation: string | null; translation?: string | null }>(entries: T[], references: string[]): T[] {
  return references.flatMap((reference) => {
    const [c, v] = reference.split(".");
    const citation = new RegExp(`(?:g[iī]ta|geeta)[^,]*,\\s*chapter ${Number(c)}, verse ${Number(v)}$`, "i");
    const found = entries.filter((e) => e.type === "PASSAGE" && citation.test(e.citation ?? ""));
    const best = found.find((e) => e.translation) ?? found[0];
    return best ? [best] : [];
  });
}
