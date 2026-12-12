import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/authedFetch", async (orig) => ({ ...(await orig<object>()), authedFetch: vi.fn() }));
import { authedFetch } from "@/lib/authedFetch";
import { DailyChatLimitError } from "@/lib/dailyChatLimit";
import { askGuru, trimHistory, MAX_HISTORY_MESSAGES } from "./guruChat";

/** The prompt, verses, chart and reply checks are tested on the server: backend/src/modules/guru/__tests__/guru.test.ts. */
const res = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  ({ ok: status < 400, status, headers: new Headers(headers), json: async () => body }) as Response;
const base = { message: "q", history: [], language: "en" as const, useChart: false };

describe("askGuru (the browser side of the server reply)", () => {
  beforeEach(() => vi.mocked(authedFetch).mockReset());

  it("caps history and message length, and sends no instructions", async () => {
    vi.mocked(authedFetch).mockResolvedValue(res(200, { success: true, data: { action: "REPLY", reply: { type: "gathering", message: "ok" }, session: null } }));
    const history = Array.from({ length: 40 }, (_, i) => ({ role: (i % 2 ? "assistant" : "user") as "user" | "assistant", content: `m${i}` }));
    await askGuru({ ...base, history, message: "q".repeat(5000) });
    const body = JSON.parse(String(vi.mocked(authedFetch).mock.calls[0][1]?.body));
    expect(body.history.length).toBe(MAX_HISTORY_MESSAGES);
    expect(body.message.length).toBe(1000);
    expect(JSON.stringify(body)).not.toMatch(/"system"|You are/);
    expect(trimHistory([1, 2, 3])).toEqual([1, 2, 3]);
  });

  it("returns the reply with the saved conversation id", async () => {
    vi.mocked(authedFetch).mockResolvedValue(res(200, { success: true, data: { action: "REPLY", reply: { type: "gathering", message: "hi" }, session: null } }, { "X-Conversation-Id": "c1" }));
    const out = await askGuru(base);
    expect(out).toMatchObject({ action: "REPLY", turn: { message: "hi", conversationId: "c1" } });
  });

  it("passes on a screened message's fixed reply", async () => {
    vi.mocked(authedFetch).mockResolvedValue(res(200, { success: true, data: { action: "OFF_TOPIC", reply: "Only astrology please." } }));
    expect(await askGuru(base)).toEqual({ action: "OFF_TOPIC", reply: "Only astrology please." });
  });

  it("maps the daily limit, rate limit and server refusals to safe messages", async () => {
    vi.mocked(authedFetch).mockResolvedValue(res(429, { success: false, code: "DAILY_CHAT_LIMIT_REACHED", message: "Limit reached.", data: { allowed: false } }));
    await expect(askGuru(base)).rejects.toBeInstanceOf(DailyChatLimitError);
    vi.mocked(authedFetch).mockResolvedValue(res(429, {}));
    await expect(askGuru(base)).rejects.toThrow(/Too many/);
    vi.mocked(authedFetch).mockResolvedValue(res(502, { success: false, code: "UNAVAILABLE", error: "secret upstream detail" }));
    await expect(askGuru(base)).rejects.toThrow(/unavailable/);
    vi.mocked(authedFetch).mockResolvedValue(res(502, { success: false, code: "UNREADABLE" }));
    await expect(askGuru(base)).rejects.toThrow(/incomplete/);
  });
});
