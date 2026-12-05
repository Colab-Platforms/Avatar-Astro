import { describe, expect, it } from "vitest";
import { inBatches, parseCsv, readImportFile } from "./knowledgeImport";

describe("knowledge import files", () => {
  it("reads quoted CSV cells with commas, quotes and new lines", () => {
    expect(parseCsv('a,b\r\n"x, ""y""\nz",2\n')).toEqual([["a", "b"], ['x, "y"\nz', "2"]]);
    expect(() => parseCsv('a\n"open')).toThrow();
  });
  it("turns CSV rows into entries", () => {
    const [e] = readImportFile("v.csv", "key,type,title,meaning_en,themes\nbg-3-1,passage,T,M,work; fear\n");
    expect(e).toMatchObject({ key: "bg-3-1", type: "PASSAGE", meanings: { en: "M" }, themes: ["work", "fear"] });
    expect(() => readImportFile("v.csv", "key,title\n")).toThrow(/missing/);
    expect(() => readImportFile("v.json", "{}")).toThrow();
  });
  it("splits a large file into small requests without losing rows", () => {
    const rows = Array.from({ length: 700 }, (_, i) => ({ key: `k${i}`, meaning: "क".repeat(400) }));
    const batches = inBatches(rows);
    expect(batches.flat()).toHaveLength(700);
    for (const b of batches) expect(new TextEncoder().encode(JSON.stringify(b)).length).toBeLessThan(200_000);
  });
});
