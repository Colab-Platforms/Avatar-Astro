import { describe, expect, it, vi } from "vitest";
import { publishedRules, relatedVerse } from "./knowledge";

const fetcher = vi.fn();
vi.mock("@/lib/authedFetch", () => ({ authedFetch: (...a: unknown[]) => fetcher(...a) }));
const answer = (data: unknown[]) => ({ ok: true, json: async () => ({ success: true, data }) });

describe("published knowledge", () => {
  it("returns reviewed rule wording by chart fact", async () => {
    fetcher.mockResolvedValue(answer([{ factKey: "dasha:venus", meaning: "reviewed" }, { factKey: null, meaning: "x" }]));
    expect(await publishedRules(["dasha:venus"], "en")).toEqual({ "dasha:venus": "reviewed" });
    fetcher.mockClear();
    expect(await publishedRules([], "en")).toEqual({});
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("shows no verse when the service fails", async () => {
    fetcher.mockRejectedValue(new Error("down"));
    expect(await relatedVerse("worry", "en")).toBeNull();
  });
});
