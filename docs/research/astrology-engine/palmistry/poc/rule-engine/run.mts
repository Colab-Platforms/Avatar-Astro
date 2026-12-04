/**
 * Demo runner for the deterministic rule-engine PoC. Prints DIFFERENT standard reports for DIFFERENT
 * synthetic observation profiles (directive §8.5/§8.6). No LLM. Synthetic observations only.
 * Run: cd backend && npx tsx ../docs/research/astrology-engine/palmistry/poc/rule-engine/run.mts
 */
import { generateStandardReport, type PalmObservation } from "./ruleEngine.mts";

const L = (o: any): any => o; // brevity helper
const profiles: Record<string, PalmObservation> = {
  "A — practical, cautious, robust (Earth hand)": {
    handedness: "Right", handType: "Earth",
    lines: {
      head: L({ status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.82, length: "short", shape: "straight", originWithLife: "joined" }),
      heart: L({ status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.77, shape: "straight", terminationMount: "Saturn" }),
      life: L({ status: "DETECTED", provenance: "USER_CONFIRMED", confidence: 0.7, curveIntoPalm: "close-to-thumb" }),
      fate: L({ status: "NOT_VISIBLE", provenance: "NOT_VISIBLE", confidence: 0 }),
    },
  },
  "B — imaginative, independent, vital (Water hand)": {
    handedness: "Left", handType: "Water",
    lines: {
      head: L({ status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.88, length: "long", shape: "sloping", originWithLife: "separated" }),
      heart: L({ status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.8, shape: "curved", terminationMount: "Jupiter" }),
      life: L({ status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.75, curveIntoPalm: "wide" }),
    },
  },
  "C — only head line clearly visible (sparse)": {
    handedness: "Right", handType: undefined,
    lines: {
      head: L({ status: "DETECTED", provenance: "USER_TRACED", confidence: 0.6, length: "long", shape: "straight" }),
      heart: L({ status: "NOT_VISIBLE", provenance: "NOT_VISIBLE", confidence: 0 }),
      life: L({ status: "LOW_CONFIDENCE", provenance: "LOW_CONFIDENCE", confidence: 0.3 }), // measured props absent -> no fabrication
    },
  },
};

for (const [name, obs] of Object.entries(profiles)) {
  const r = generateStandardReport(obs);
  console.log(`\n================ PROFILE ${name} ================`);
  console.log(`engine=${r.generatedBy} usedLLM=${r.usedLLM} handType=${r.handType ?? "—"} schools=${r.schoolsApplied.join(",")}`);
  console.log(`observedLines: ${JSON.stringify(r.observedLines)}`);
  for (const s of r.sections) {
    console.log(`  [${s.category}]`);
    for (const it of s.items) console.log(`    • ${it.text}\n        ↳ ${it.source} · provenance=${it.provenance} · review=${it.expertReviewStatus}${it.limitations ? ` · note: ${it.limitations}` : ""}`);
  }
  if (r.conflictsNoted.length) console.log(`  conflicts: ${JSON.stringify(r.conflictsNoted)}`);
  console.log(`  sources: ${r.sourceList.join("; ") || "—"}`);
}

// School-filtering demo: same joined-head feature, Indian school requested -> different (separate) reading.
const indian = generateStandardReport({ handedness: "Right", schools: ["indian-samudrika"], lines: { head: { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.8, originWithLife: "joined" } } });
console.log(`\n================ SCHOOL FILTER (indian-samudrika only) ================`);
for (const s of indian.sections) for (const it of s.items) console.log(`    • ${it.text}\n        ↳ ${it.source}`);
