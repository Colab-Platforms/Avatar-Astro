import { afterEach, describe, expect, it, vi } from "vitest";
import { authedFetch } from "@/lib/authedFetch";
import { withKnowledge } from "./knowledge";

vi.mock("@/lib/authedFetch", () => ({ authedFetch: vi.fn() }));
const base = { verses: [], story: null, calendar: null, calendarAsked: false };
const reply = (body: unknown, status = 200) => vi.mocked(authedFetch).mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe("withKnowledge", () => {
  afterEach(() => vi.resetAllMocks());
  it("uses a published Gita verse", async () => {
    reply({ success: true, data: [{ key: "bg-2-47", type: "PASSAGE", title: "t", citation: "Bhagavad Gita, Chapter 2, Verse 47", meaning: "m", note: "n" }] });
    expect((await withKnowledge("work", base)).verses).toMatchObject([{ key: "2.47", reference: "Chapter 2, Verse 47", meaning: "m" }]);
  });
  it("takes at most three Gita verses", async () => {
    reply({ success: true, data: [1, 2, 3, 4].map((n) => ({ key: `bg-2-${n}`, type: "PASSAGE", title: "t", citation: `Bhagavad Gita, Chapter 2, Verse ${n}`, meaning: "m", note: null })) });
    expect((await withKnowledge("work", base)).verses.map((v) => v.key)).toEqual(["2.1", "2.2", "2.3"]);
  });
  it("keeps the built-in grounding when nothing is published or the call fails", async () => {
    reply({ success: true, data: [] });
    expect(await withKnowledge("work", base)).toEqual(base);
    reply({ success: false }, 503);
    expect(await withKnowledge("work", base)).toEqual(base);
    vi.mocked(authedFetch).mockRejectedValue(new Error("offline"));
    expect(await withKnowledge("work", base)).toEqual(base);
  });
});
