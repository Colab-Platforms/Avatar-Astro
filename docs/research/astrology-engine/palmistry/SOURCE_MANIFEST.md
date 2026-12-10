# Palmistry Local Book Library — SOURCE_MANIFEST

Agent B (Hasta Rekha knowledge extraction). Compiled 2026-12-07. Books live in
`docs/research/astrology-engine/palmistry/books/` and are **development-time research inputs only**
(must stay out of Git, out of the Vercel/Render deployments, no runtime book processing).

Interpretation text produced from these books in our deliverables is our **own concise paraphrase** of
traditional concepts (facts/associations are not copyrightable); we never copy authored prose verbatim.
Illustrations/plates may carry separate rights — do not reuse scans without checking.

## Tooling note (how these were read)
- PDF **page rendering is unavailable** in this environment (`pdftoppm` / poppler image tools not installed),
  so the Read tool cannot render PDF pages or plates.
- **`pdftotext` IS available** and was used to extract each PDF's text layer to the scratchpad for reading/grep.
- Plates/diagrams in all three PDFs were therefore **not** visually inspected; only text was extracted.
  Figure/plate references in the extracted-knowledge files come from the surrounding **text captions**, not
  from viewing the plates.

---

## 1. Cheiro — *Cheiro's Language of the Hand*
| Field | Value |
|-------|-------|
| File | `cheiroslanguageo00chei_1-pdf.pdf` (50.7 MB) |
| Exact title (title page) | *Cheiro's Language of the Hand: A Complete Practical Work on the Sciences of Cheirognomy and Cheiromancy, Containing the System, Rules, and Experience of Cheiro* |
| Author | Cheiro — "Leigh, Count de Hamong" (Louis Hamon) |
| Edition / printing | "**Ninth Edition**", "Revised and Enlarged Edition"; "Fifty-five full-page illustrations" |
| Publisher | Rand, McNally & Co. (23 Oxford Street, London; Chicago and New York) |
| Copyright / year | **Copyright 1897, by Leigh de Hamong**; Library of Congress deposit stamp **"JUL 2 1900"** (so this printing ≈1900) |
| Language | English |
| Original download URL | Internet Archive — **archive.org/details/cheiroslanguageo00chei** (filename stem `cheiroslanguageo00chei` matches the local scan). Also catalogued by `sources.ts` as `https://archive.org/details/languageofhand00chei`. |
| Copyright / commercial status | **Public domain (US)** (pre-1929 publication); commercial-use US = true; worldwide clearance = needs-review. |
| OCR / text quality | **High.** Body text layer is clean and continuous. The CONTENTS pages and some plate-caption pages are mangled by dot-leaders / scan noise, and decorative/plate pages interleave OCR garbage, but every prose chapter read cleanly. |
| Maps to rule `sourceId` | **`cheiro-loth-1897`** (school: western-classical). NOTE: the already-shipped `CHEIRO_RULES` in `catalogueExpansion.ts` were extracted from a *different* Cheiro book, *Palmistry for All* (`cheiro-pfa-1916`). This local book is a **distinct, earlier work** and its chapter/plate layout differs — do not reuse `cheiro-pfa-1916` section refs for it. |

## 2. Edward Heron-Allen — *Practical Cheirosophy*
| Field | Value |
|-------|-------|
| File | `practicalcheiros00hero-pdf.pdf` (29.8 MB) |
| Exact title (title page) | *Practical Cheirosophy: A Synoptical Study of the Science of the Hand* |
| Author | Edward Heron-Allen (author of *The Science of the Hand*, *A Manual of Cheirosophy*, *A Discourse of Chyromancie*, *Codex Chiromantiæ*, etc.). Plates by Rosamund Brunel Horsley. |
| Edition / year | Copyright page: **Copyright 1887, by G. P. Putnam's Sons**; title page dated **1887**. |
| Publisher | G. P. Putnam's Sons, New York and London (The Knickerbocker Press). |
| Language | English |
| Original download URL | Internet Archive — **archive.org/details/practicalcheiros00hero** (filename stem `practicalcheiros00hero` matches the local scan). |
| Copyright / commercial status | **Public domain (US)**; commercial-use US = true; worldwide clearance = needs-review. |
| OCR / text quality | **Low-to-medium.** The text layer is heavily degraded: title page, many headers and the plate pages are OCR noise, and body paragraphs are interrupted by stray characters and column-bleed. However, the Part IV "Cheiromancy or Palmistry" section (mounts + the six principal lines, pp. ~92–119) extracted well enough to read interpretations. Treat finer details as lower-confidence; re-verify against a cleaner edition before shipping. |
| Maps to rule `sourceId` | **`heron-allen-1885`** (school: western-classical). ⚠️ **Discrepancy:** `sources.ts` records that id as title *"A Manual of Cheirosophy", year 1885*. The **local book is a different title and year** — *Practical Cheirosophy*, **1887**. Recommend either (a) correct `heron-allen-1885` metadata, or (b) add a new source id (e.g. `heron-allen-practical-1887`) before any rule cites this scan. Flagged for the integration agent; I did not edit code. |

## 3. *Samudrika Shastra* (Sanskrit with Hindi commentary)
| Field | Value |
|-------|-------|
| Files | `Samudrika Shastra - Ghan Shyam Das and Radha Krishna Mishra.pdf` (77.1 MB) and OCR text `…-txt.txt` (0.83 MB, 7,246 lines) — **prefer the .txt** (searchable). |
| Exact title (title page, Devanagari) | *Sāmudrika Śāstra* — "श्रीसमुद्रेण प्रोक्तम्" ("as spoken by Samudra"), with word-by-word Hindi *ṭīkā* (सान्वय हिन्दीटीका सहित). |
| Author / attribution | Sanskrit verse tradition attributed to the sage **Samudra**; this edition prepared with the help of **Pandit Ghanshyam Das** (Hamirpur) and composed by **Radha Krishna Mishra** (of Argalpur). Matches the `sources.ts` attribution. |
| Edition / publisher | **Shri Venkateshwar Steam Press, Bombay** (Khemraj Shrikrishnadas Prakashan) — the classic Venkateshwar Press lithographed edition. No clear Gregorian year printed on the captured front matter. |
| Language | Sanskrit (verses) + Hindi (anvaya / commentary), Devanagari script. |
| Scope | A **whole-body physiognomy** text (feet, legs, torso, face, hair, women's & animal lakshanas, etc.). Palmistry proper = the **karatala-rekhā (palm-line) chapter**, Sanskrit verses ~**134–182** on **printed pages 29–40** of the scan, plus scattered hand verses in the body (e.g., finger/nail verses ~23, 35–44; women's-hand verses ~pp. 123). |
| Original download URL | **Local scan** (no discoverable canonical download URL for this exact Venkateshwar printing). |
| Copyright / commercial status | **Rights-pending.** Underlying Sanskrit verses are traditional/public-domain concepts, but **this specific modern printed edition + its Hindi commentary are copyrighted** → commercial-use = false, worldwide clearance = needs-review. Cite the *tradition* + verse number; do not ship the edition's prose or its lithograph plates. |
| OCR / text quality | **Medium (Devanagari).** Decorative front pages are noise; the verse body is readable but has recurring OCR errors (conjunct breakage, ऌ/ळ confusion, missing mātrās). Printed page numbers appear inline (e.g., "३९" = 39) and were used to anchor citations. Verse numbers (१३४ etc.) are reliable anchors; transliterations in our files are normalized by hand. |
| Maps to rule `sourceId` | **`samudrika-das-mishra`** (school: indian-samudrika). Keep strictly separate from the Western sources. |

---

## Rights summary
| sourceId | School | US commercial | Worldwide | Edition rights |
|----------|--------|---------------|-----------|----------------|
| `cheiro-loth-1897` | western-classical | ✅ yes (PD-US) | needs-review | n/a (PD) |
| `heron-allen-1885` (local = *Practical Cheirosophy* 1887) | western-classical | ✅ yes (PD-US) | needs-review | metadata correction recommended |
| `samudrika-das-mishra` | indian-samudrika | ❌ no | needs-review | **rights-pending** (modern edition + commentary ©) |

All rules derived here are `expertReviewStatus: unreviewed`.
