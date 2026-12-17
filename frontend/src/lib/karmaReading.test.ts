import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/authedFetch", async (orig) => ({ ...(await orig<object>()), authedFetch: vi.fn() }));
import { authedFetch } from "@/lib/authedFetch";
import i18n from "@/i18n";
import { askKarma } from "./karmaReading";

// The server is MOCKED; prompt and reply checks are tested on the backend.
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const answer = { thought: "Habits shape us.", action: "Thank one person.", remember: "Begin again." };

describe("askKarma", () => {
  beforeEach(() => vi.mocked(authedFetch).mockReset());

  it("sends only the question, recent turns and language", async () => {
    vi.mocked(authedFetch).mockResolvedValue(reply(200, { success: true, data: answer }));
    expect(await askKarma("  What now?  ", null, [], "en")).toEqual(answer);
    const [url, init] = vi.mocked(authedFetch).mock.calls[0];
    expect(String(url)).toMatch(/\/inner-voice\/karma\/reply$/);
    expect(JSON.parse(String(init?.body))).toEqual({ question: "What now?", previous: [], language: "en" });
  });

  it.each([
    [502, { code: "CHECK_FAILED" }, "bad"],
    [502, { code: "WRONG_LANGUAGE" }, "wrongLanguage"],
    [502, { code: "UNAVAILABLE" }, "unavailable"],
    [429, {}, "rate"],
  ])("maps a %s %o reply to a safe message", async (status, body, key) => {
    vi.mocked(authedFetch).mockResolvedValue(reply(status, body));
    await expect(askKarma("What now?", null, [], "en")).rejects.toThrow(i18n.t(`karma.errors.${key}`, { lng: "en" }));
  });
});
