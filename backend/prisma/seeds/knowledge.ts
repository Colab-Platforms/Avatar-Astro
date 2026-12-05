// Run with: npm run db:seed:knowledge
// Loads the app's current verses and stories as DRAFT. Existing entries are never overwritten, so reviewed text is safe.
import { readFileSync } from "node:fs";
import prisma from "../../prisma.js";
import { checksumOf } from "../../src/modules/knowledge/knowledge.rules.js";
import { classifyThemes } from "../../src/modules/knowledge/themes.js";

const { verses, stories } = JSON.parse(readFileSync(new URL("./data/knowledge.json", import.meta.url), "utf8"));

const astroRules = JSON.parse(readFileSync(new URL("./data/astroRules.json", import.meta.url), "utf8"));

const source = (slug: string, title: string) => prisma.kbSource.upsert({ where: { slug }, update: {}, create: { slug, title } });

async function main() {
  // No edition or licence is recorded for the existing text. A reviewer must add them before anything can be published.
  const gita = await source("bhagavad-gita-unverified", "Bhagavad Gita (edition not yet recorded)");
  const upanishads = await source("upanishads-unverified", "Upanishads (edition not yet recorded)");
  const retellings = await source("app-retellings", "Bhagavata Purana stories retold by the app team");

  // Meaning text the Kundali page already shows. Its author and basis are not recorded, so it too starts as an unlicensed draft.
  const meanings = await source("app-kundali-meanings", "Traditional meanings shown on the app's Kundali page (author not recorded)");

  const rows = [
    ...astroRules.map((r: any) => ({
      key: r.key, type: "ASTRO_RULE" as const, sourceId: meanings.id, title: r.title,
      meanings: r.meanings, factKey: r.factKey, themes: [] as string[],
    })),
    ...verses.map((v: any) => ({
      key: v.id, type: "PASSAGE" as const, sourceId: v.source === "Bhagavad Gita" ? gita.id : upanishads.id,
      title: `${v.source}, ${v.reference}`, citation: `${v.source}, ${v.reference}`,
      originalText: v.devanagari, transliteration: v.transliteration, meanings: { en: v.meaning }, note: v.context,
      themes: classifyThemes(v.themes.join(", ")), checksum: checksumOf(v.devanagari),
    })),
    ...stories.map((s: any) => ({
      key: `story-${s.id}`, type: "STORY" as const, sourceId: retellings.id, title: s.title,
      meanings: { en: s.summary }, note: s.lesson, themes: classifyThemes(`${s.cues.join(", ")}`),
    })),
  ];
  const { count } = await prisma.kbEntry.createMany({ data: rows, skipDuplicates: true });
  console.log(`Knowledge base: ${count} new DRAFT entries (${rows.length} in the seed file).`);
  const untagged = rows.filter((r) => r.type !== "ASTRO_RULE" && r.themes.length === 0).map((r) => r.key);
  if (untagged.length) console.log(`No theme matched, tag by hand: ${untagged.join(", ")}`);
}

main()
  .catch((e) => { console.error("Seed failed:", e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
