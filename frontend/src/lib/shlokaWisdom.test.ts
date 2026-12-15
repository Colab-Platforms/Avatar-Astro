import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/lib/authedFetch", async (orig) => ({ ...(await orig<object>()), authedFetch: vi.fn() }));
import { authedFetch } from "@/lib/authedFetch";
import i18n from "@/i18n";
import { SHLOKAS } from "@/data/shlokaCatalog";
import { fetchWisdom, shareText } from "./shlokaWisdom";

describe("shloka catalog integrity", () => {
  it("has unique ids and complete, non-empty fields for every verse", () => {
    expect(new Set(SHLOKAS.map((s) => s.id)).size).toBe(SHLOKAS.length);
    for (const s of SHLOKAS) {
      for (const f of [s.reference, s.devanagari, s.transliteration, s.meaning, s.context] as string[]) expect(f.trim().length).toBeGreaterThan(0);
      expect(s.themes.length).toBeGreaterThan(0);
      // Devanagari must actually contain Devanagari; transliteration must not.
      expect(/[ऀ-ॿ]/.test(s.devanagari)).toBe(true);
      expect(/[ऀ-ॿ]/.test(s.transliteration)).toBe(false);
      // Verse lines match between script and transliteration (same number of lines).
      expect(s.devanagari.split("\n").length).toBe(s.transliteration.split("\n").length);
    }
  });
});

describe("shareText", () => {
  it("builds copyable text with reference, verse and meaning", () => {
    const t = shareText({ source: "Bhagavad Gita", chapter: "Chapter 2, Verse 47", devanagari: "d", transliteration: "t", meaning: "m" });
    expect(t).toBe("Bhagavad Gita Chapter 2, Verse 47\n\nd\n\nt\n\nm");
  });
});

// The server is MOCKED; the prompt and verse checks are tested on the backend.
describe("fetchWisdom", () => {
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
  beforeEach(() => vi.mocked(authedFetch).mockReset());
  afterEach(() => localStorage.clear());

  it("sends the situation to the server and returns its result", async () => {
    vi.mocked(authedFetch).mockResolvedValue(reply(200, { success: true, data: { id: "up-satyam", application: "Be honest." } }));
    expect((await fetchWisdom("a conflict", "")).id).toBe("up-satyam");
    const [url, init] = vi.mocked(authedFetch).mock.calls[0];
    expect(String(url)).toMatch(/\/inner-voice\/shloka\/reply$/);
    expect(JSON.parse(String(init?.body))).toEqual({ situation: "a conflict", scripture: "" });
  });

  it("maps failures to safe messages", async () => {
    vi.mocked(authedFetch).mockResolvedValue(reply(502, { code: "UNAVAILABLE" }));
    await expect(fetchWisdom("x", "")).rejects.toThrow(/unavailable/);
    vi.mocked(authedFetch).mockResolvedValue(reply(429, {}));
    await expect(fetchWisdom("x", "")).rejects.toThrow(/Too many/);
    localStorage.setItem("mybhagya_lang", "hi");
    vi.mocked(authedFetch).mockResolvedValue(reply(502, { code: "WRONG_LANGUAGE" }));
    await expect(fetchWisdom("x", "")).rejects.toThrow(i18n.t("guru.errors.wrongLanguage", { lng: "hi" }));
  });
});
