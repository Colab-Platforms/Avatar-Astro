import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/authedFetch", async (orig) => ({ ...(await orig<object>()), authedFetch: vi.fn() }));

import { authedFetch } from "@/lib/authedFetch";
import { fetchDailyReading, fetchInnerVoiceState, importLocalInnerVoice } from "@/lib/innerVoiceState";

const reply = (data: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify({ success: status < 400, data }), { status }));

beforeEach(() => {
  localStorage.clear();
  vi.mocked(authedFetch).mockReset();
});

describe("Inner Voice data on the server", () => {
  it("copies what an older version kept in this browser once, then removes it from the browser", async () => {
    localStorage.setItem("iv_profile", JSON.stringify({ name: "Asha", reason: "calm" }));
    localStorage.setItem("iv_karma_v2", JSON.stringify([{ date: "2026-12-10", composite: 40 }]));
    localStorage.setItem("iv_done_2026-12-10", JSON.stringify(["mantra"]));
    localStorage.setItem("iv_horoscope_streak_v1", "keep");
    vi.mocked(authedFetch).mockImplementation(() => reply({ imported: 1 }));

    expect(await importLocalInnerVoice()).toBe(true);
    const [url, init] = vi.mocked(authedFetch).mock.calls[0];
    expect(String(url)).toMatch(/\/inner-voice\/state\/import$/);
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({
      profile: { name: "Asha", reason: "calm" },
      history: [{ date: "2026-12-10", composite: 40 }],
      days: { "2026-12-10": ["mantra"] },
    });
    expect(localStorage.getItem("iv_profile")).toBeNull();
    expect(localStorage.getItem("iv_karma_v2")).toBeNull();
    expect(localStorage.getItem("iv_done_2026-12-10")).toBeNull();
    expect(localStorage.getItem("iv_horoscope_streak_v1")).toBe("keep");

    expect(await importLocalInnerVoice()).toBe(false); // nothing left to copy
    expect(authedFetch).toHaveBeenCalledTimes(1);
  });

  it("keeps the browser data when the copy fails, to try again later", async () => {
    localStorage.setItem("iv_karma_v2", "[]");
    vi.mocked(authedFetch).mockImplementation(() => reply(null, 500));
    expect(await importLocalInnerVoice()).toBe(false);
    expect(localStorage.getItem("iv_karma_v2")).toBe("[]");
  });

  it("fills in anything missing or malformed in the saved state", async () => {
    vi.mocked(authedFetch).mockImplementation(() => reply({ profile: { reason: 5, exists: true }, history: [{ date: "2026-12-10", composite: 30 }, { bad: 1 }], done: ["yoga", 3] }));
    const s = await fetchInnerVoiceState("2026-12-11");
    expect(s.profile).toMatchObject({ reason: "", exists: true, memoryOn: false });
    expect(s.history).toEqual([{ date: "2026-12-10", composite: 30 }]);
    expect(s.done).toEqual(["yoga"]);
  });

  it("refuses a daily reading without its verse", async () => {
    vi.mocked(authedFetch).mockImplementation(() => reply({ day: "2026-12-11" }));
    await expect(fetchDailyReading()).rejects.toThrow();
  });
});
