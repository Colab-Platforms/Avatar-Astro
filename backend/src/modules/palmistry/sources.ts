/**
 * ASTRO-CP5B — Verified source catalogue for the Palmistry knowledge engine.
 * Public-domain / traditional-concept sources only. Commercial-use rights per source (⚖️ = confirm the exact
 * edition/translation + any illustrations before shipping quotes/scans). Worldwide clearance is NOT implied by
 * US public-domain status alone (directive §7).
 */
export interface Source {
  id: string; title: string; author: string; year: number; school: "western-classical" | "indian-samudrika";
  edition?: string; url: string;
  copyright: "public-domain-US" | "traditional-concept" | "rights-pending";
  commercialUseUS: boolean; worldwideClearance: "confirmed" | "needs-review";
}

export const SOURCE_CATALOGUE_VERSION = "palm-sources@1.1.0";

export const SOURCES: Source[] = [
  { id: "cheiro-pfa-1916", title: "Palmistry for All", author: "Cheiro (Louis Hamon)", year: 1916, school: "western-classical",
    edition: "G. P. Putnam's Sons, May 1916 copyright, twenty-second impression (Project Gutenberg #20480)", url: "https://www.gutenberg.org/ebooks/20480", copyright: "public-domain-US", commercialUseUS: true, worldwideClearance: "needs-review" },
  { id: "cheiro-loth-1897", title: "The Language of the Hand", author: "Cheiro (Louis Hamon)", year: 1897, school: "western-classical",
    url: "https://archive.org/details/languageofhand00chei", copyright: "public-domain-US", commercialUseUS: true, worldwideClearance: "needs-review" },
  { id: "benham-1900", title: "The Laws of Scientific Hand Reading", author: "William G. Benham", year: 1901, school: "western-classical",
    edition: "G. P. Putnam's Sons, 1901 (Chest of Books transcription)", url: "https://chestofbooks.com.stason.org/new-age/palmistry/Hand-Reading/index.html", copyright: "public-domain-US", commercialUseUS: true, worldwideClearance: "needs-review" },
  { id: "heron-allen-1885", title: "A Manual of Cheirosophy", author: "Edward Heron-Allen", year: 1885, school: "western-classical",
    url: "https://archive.org/details/manualofcheiroso00hero", copyright: "public-domain-US", commercialUseUS: true, worldwideClearance: "needs-review" },
  // §2: the local reference book is "Practical Cheirosophy" (1887), a distinct work from the 1885 "Manual of
  // Cheirosophy" above. Extracted passages (Agent B) cite this edition; do not reuse the 1885 refs for it.
  { id: "heron-allen-practical-1887", title: "Practical Cheirosophy", author: "Edward Heron-Allen", year: 1887, school: "western-classical",
    edition: "A manual of palmistry; local searchable copy, printed pages cited.", url: "https://archive.org/details/practicalcheiro00herogoog", copyright: "public-domain-US", commercialUseUS: true, worldwideClearance: "needs-review" },
  { id: "samudrika-tradition", title: "Hast Samudrika Shastra (traditional concepts)", author: "Traditional / various", year: 0, school: "indian-samudrika",
    url: "https://en.wikipedia.org/wiki/Samudrika_Shastra", copyright: "traditional-concept", commercialUseUS: false, worldwideClearance: "needs-review" },
  { id: "samudrika-das-mishra", title: "Samudrika Shastra (Sanskrit with Hindi commentary)", author: "Ghan Shyam Das and Radha Krishna Mishra (local edition attribution)", year: 0, school: "indian-samudrika",
    edition: "Local reference scan and OCR, printed pages cited. Edition rights pending.", url: "", copyright: "rights-pending", commercialUseUS: false, worldwideClearance: "needs-review" },
];
