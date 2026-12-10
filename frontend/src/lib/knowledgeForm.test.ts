import { describe, expect, it } from "vitest";
import { buildCitation, buildFactKey, describeFactKey, suggestKey, uniqueSlug } from "./knowledgeForm";

describe("knowledge forms", () => {
  it("builds chart facts in the server's format and reads them back", () => {
    expect(buildFactKey("moon", "Sagittarius")).toBe("moon:sign:sagittarius");
    expect(buildFactKey("nakshatra", "Purva Phalguni")).toBe("moon:nakshatra:purva-phalguni");
    expect(buildFactKey("dasha", "Venus")).toBe("dasha:venus");
    expect(buildFactKey("house", "Saturn", "2")).toBe("planet:saturn:house:2");
    expect(buildFactKey("house", "Saturn")).toBe("");
    expect(describeFactKey("planet:saturn:house:2")).toBe("Saturn in house 2");
    expect(describeFactKey("moon:nakshatra:purva-phalguni")).toBe("Birth nakshatra: Purva Phalguni");
    expect(describeFactKey("something:else")).toBe("something:else");
  });
  it("never reuses a source slug and suggests readable keys", () => {
    expect(uniqueSlug("Gita Press", ["gita-press", "gita-press-2"])).toBe("gita-press-3");
    expect(uniqueSlug("गीता", [])).toBe("source");
    const f = { title: "", work: "Bhagavad Gita", chapter: "2", verse: "47", factKey: "" };
    expect(suggestKey("PASSAGE", f, "x")).toBe("bg-2-47");
    expect(suggestKey("ASTRO_RULE", { ...f, factKey: "dasha:venus" }, "x")).toBe("rule-dasha-venus");
    expect(suggestKey("STORY", { ...f, title: "कथा" }, "abc")).toBe("story-abc");
    expect(buildCitation("Bhagavad Gita", "2", "47")).toBe("Bhagavad Gita, Chapter 2, Verse 47");
  });
});
