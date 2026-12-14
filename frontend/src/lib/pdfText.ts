/**
 * Reads the text of a PDF book in the browser, so it can go through the same verse splitter as a text file. It only
 * works for PDFs whose text can be selected: a scanned page is a picture and has no text to read.
 */
export interface PdfPiece {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Line {
  text: string;
  y: number;
}

const HEADING = /^(chapter|discourse|book|adhyaya?|part|canto)\b|\b(chapter|discourse|book)\.?$/i;

/** The pieces of one page joined into lines, top to bottom and left to right. */
function linesOf(pieces: PdfPiece[]): Line[] {
  const rows: { y: number; pieces: PdfPiece[] }[] = [];
  for (const piece of [...pieces].filter((p) => p.str.trim()).sort((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(row.y - piece.y) <= Math.max(2, piece.height * 0.4)) row.pieces.push(piece);
    else rows.push({ y: piece.y, pieces: [piece] });
  }
  return rows.map(({ y, pieces: row }) => {
    let text = "";
    let end = 0;
    for (const p of row.sort((a, b) => a.x - b.x)) {
      // A visible gap between two pieces is a space; touching pieces are one word.
      if (text && p.x - end > p.height * 0.15) text += " ";
      text += p.str;
      end = p.x + p.width;
    }
    return { text: text.replace(/\s+/g, " ").trim(), y };
  });
}

/** Running titles and page numbers: lines at the top or bottom that come back on many pages. */
function withoutPageFurniture(pages: Line[][]): Line[][] {
  const shape = (t: string) => t.replace(/\d+|\b[ivxlc]+\b/gi, "").replace(/\W+/g, "").toLowerCase();
  const edges = (lines: Line[]) => [...new Set([0, 1, lines.length - 2, lines.length - 1])].filter((i) => i >= 0 && i < lines.length);
  const seen = new Map<string, number>();
  for (const lines of pages) {
    for (const s of new Set(edges(lines).map((i) => shape(lines[i].text)))) seen.set(s, (seen.get(s) ?? 0) + 1);
  }
  const often = Math.max(3, Math.ceil(pages.length * 0.3));
  let lastHeading = "";
  return pages.map((lines) => {
    const edge = new Set(edges(lines));
    return lines.filter((line, i) => {
      if (!edge.has(i)) return true;
      if (/^[\divxlc\s.\-–—]{1,8}$/i.test(line.text) && !/^\d+\.\s/.test(line.text)) return false;
      // A chapter title printed on every page is kept where it changes, because that starts the chapter.
      if (HEADING.test(line.text)) {
        const changed = line.text !== lastHeading;
        lastHeading = line.text;
        return changed;
      }
      // A numbered verse is never furniture, however alike two of them look.
      return /^\d+\.\s|\(\d+\)\W*$/.test(line.text) || (seen.get(shape(line.text)) ?? 0) < often;
    });
  });
}

/** The book as plain text, with a blank line between paragraphs. */
export function pagesToText(pages: PdfPiece[][]): string {
  const out: string[] = [];
  for (const lines of withoutPageFurniture(pages.map(linesOf))) {
    const gaps = lines.slice(1).map((l, i) => lines[i].y - l.y).sort((a, b) => a - b);
    // Ordinary line spacing: taken from the smaller gaps, so a page of short paragraphs is read right.
    const usual = gaps[Math.floor((gaps.length - 1) / 4)] ?? 0;
    lines.forEach((line, i) => {
      const previous = out[out.length - 1];
      // A wider gap starts a paragraph. Across pages, only a finished sentence does.
      const newParagraph = i ? lines[i - 1].y - line.y > usual * 1.4 : !!previous && /[.!?।॥)"”]$/.test(previous);
      if (newParagraph && previous) out.push("");
      const last = out[out.length - 1];
      // Join a word split by a hyphen at the end of a line.
      if (last && /[a-z]-$/.test(last) && /^[a-z]/.test(line.text)) out[out.length - 1] = last.slice(0, -1) + line.text;
      else out.push(line.text);
    });
  }
  return out.join("\n");
}

export async function readPdf(file: File): Promise<string> {
  // Loaded only when a PDF is chosen, so no other page carries the PDF library.
  const [pdfjs, worker] = await Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const loading = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await loading.promise;
    const pages: PdfPiece[][] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const content = await (await doc.getPage(n)).getTextContent();
      pages.push(content.items.flatMap((item) => ("str" in item
        ? [{ str: item.str, x: item.transform[4], y: item.transform[5], width: item.width, height: item.height }]
        : [])));
    }
    const text = pagesToText(pages);
    if (text.length < doc.numPages * 50) throw new Error("This PDF has little or no selectable text. It is probably a scan, which cannot be read.");
    return text;
  } finally {
    await loading.destroy();
  }
}
