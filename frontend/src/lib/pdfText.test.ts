import { describe, expect, it } from "vitest";
import { pagesToText, type PdfPiece } from "./pdfText";

const at = (str: string, y: number, x = 50): PdfPiece => ({ str, x, y, width: str.length * 5, height: 10 });

describe("pagesToText", () => {
  it("drops running titles and page numbers, and keeps each chapter heading once", () => {
    const page = (chapter: string, verse: number, comment = "A comment on it.") => [
      at("THE YOGA SUTRAS", 800), at(chapter, 780), at(`${verse}. A teaching to re-`, 700), at("member well.", 688),
      at(comment, 640), at(String(verse), 40),
    ];
    const text = pagesToText([page("BOOK I", 1), page("BOOK I", 2, "Second thought."), page("BOOK II", 1, "Third one."), page("BOOK II", 2, "Last words.")]);
    expect(text).not.toMatch(/YOGA SUTRAS/);
    expect(text.match(/BOOK I$/gm)).toHaveLength(1);
    expect(text.match(/BOOK II$/gm)).toHaveLength(1);
    expect(text).toContain("1. A teaching to remember well.\n\nA comment on it.");
  });

  it("joins pieces of a line in order, with spaces only where there is a gap", () => {
    expect(pagesToText([[at("world", 700, 90), at("Hel", 700, 50), at("lo", 700, 65)]])).toBe("Hello world");
  });
});
