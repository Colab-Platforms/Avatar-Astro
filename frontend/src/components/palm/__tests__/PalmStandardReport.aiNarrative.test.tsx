import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent, within } from "@testing-library/react";

vi.mock("@/lib/authedFetch", () => ({ authedFetch: vi.fn() }));
vi.mock("../PalmPhoto", () => ({
  PALM_LINES: ["heart", "head", "life", "fate"],
  PalmPhoto: () => <div data-testid="palm-photo" />,
}));
vi.mock("@/features/wallet/components/RechargeModal", () => ({
  default: ({ open, onSuccess }: { open: boolean; onSuccess?: (p: number) => void }) =>
    (open ? <div data-testid="recharge-modal"><button data-testid="recharge-success" onClick={() => onSuccess?.(10000)}>recharge</button></div> : null),
}));

import { authedFetch } from "@/lib/authedFetch";
import { PalmStandardReport } from "../PalmStandardReport";

const okJson = (data: unknown, status = 200) => ({ ok: status < 400, status, json: async () => ({ success: status < 400, data }) });
const url = (c: unknown[]) => String(c[0]);
const priceOf = (p: unknown) => okJson(p);
const isNarrativePost = (c: unknown[]) => url(c).endsWith("/ai-narrative") && (c[1] as RequestInit | undefined)?.method === "POST";

const photo = { url: "x", enhancedUrl: "x", width: 10, height: 10, frame: { geometry: {
  handType: "Earth", palmWidthToLengthRatio: 0.7, thumbAngleDeg: 40, fingerLengthRatios: { index: 0.9, middle: 1, ring: 0.95, pinky: 0.75 },
} } } as any;
const observation = { schemaVersion: "palm-obs@1.0.0", handedness: "Right", lines: {} } as any;
const report = {
  generatedBy: "deterministic-rule-engine", usedLLM: false,
  versions: { observationSchema: "palm-obs@1.0.0", ruleCatalogue: "palm-rules@3.0.0", engine: "palm-engine@1.1.0" },
  handednessInPhoto: "Right", observedLines: {},
  sections: [{ category: "mentality", items: [{ ruleId: "r", text: "a terse rule", localeKey: "r", modifiers: [], modifiersHi: [], source: "Palmistry for All", chapter: "Ch", provenance: "x", school: "western-classical", expertReviewStatus: "unreviewed", sourceVerified: true }] }],
  uncertainObservations: [], unsupportedFeatures: [], unsupportedFeaturesHi: [], conflictsNoted: [],
  schoolsApplied: ["western-classical"], sources: ["Palmistry for All"], limitations: [], limitationsHi: [],
} as any;

const narrativeData = { usedLLM: true, narrative: { overview: "Your overview here.", sections: [{ title: "Mind", body: "focused thinking" }], closing: "Go gently." } };
const renderReport = () => render(<PalmStandardReport report={report} photo={photo} observation={observation} onRetake={() => {}} onEdit={() => {}} />);

// Route the mocked authedFetch by URL: price first, then (optionally) the narrative POST.
function wire(price: unknown, narrative: { body: unknown; status?: number } | null) {
  vi.mocked(authedFetch).mockImplementation((...args: any[]) => {
    const u = url(args);
    if (u.endsWith("/ai-narrative/price")) return Promise.resolve(priceOf(price) as any);
    if (u.endsWith("/ai-narrative")) return Promise.resolve(okJson(narrative?.body ?? null, narrative?.status ?? 200) as any);
    return Promise.resolve(okJson({}) as any);
  });
}

describe("PalmStandardReport — written reading as default", () => {
  beforeEach(() => { vi.mocked(authedFetch).mockReset(); });

  it("auto-generates the reading on mount when affordable (no button, no click)", async () => {
    wire({ priced: true, coins: 5, walletCoins: 20, canAfford: true }, { body: narrativeData });
    renderReport();
    expect(await screen.findByText("Your overview here.")).toBeInTheDocument();
    expect(screen.getByText("Mind")).toBeInTheDocument();
    expect(screen.queryByTestId("palm-ai-generate")).toBeNull();
    const posts = vi.mocked(authedFetch).mock.calls.filter(isNarrativePost);
    expect(posts).toHaveLength(1);
  });

  it("shows an in-place reading loader while generating, with the rest of the report still visible", async () => {
    vi.mocked(authedFetch).mockImplementation((...args: any[]) => {
      const u = url(args);
      if (u.endsWith("/ai-narrative/price")) return Promise.resolve(priceOf({ priced: true, coins: 5, walletCoins: 20, canAfford: true }) as any);
      if (u.endsWith("/ai-narrative")) return new Promise(() => {}); // never resolves → stays pending
      return Promise.resolve(okJson({}) as any);
    });
    renderReport();
    // The surrounding report stays on screen; only the reading section shows the loader.
    expect(await screen.findByTestId("palm-results")).toBeInTheDocument();
    expect(screen.getByTestId("palm-reading-loader")).toBeInTheDocument();
    expect(screen.queryByTestId("palm-ai-reading")).toBeNull();
  });

  it("does not render the old AI-reading or Reflect framing", async () => {
    wire({ priced: true, coins: 5, walletCoins: 20, canAfford: true }, { body: narrativeData });
    renderReport();
    await screen.findByText("Your overview here.");
    expect(screen.queryByText(/AI reading/i)).toBeNull();
    expect(screen.queryByText(/Reflect on your reading/i)).toBeNull();
    expect(screen.queryByText(/Pick one theme/i)).toBeNull();
  });

  it("when unaffordable: shows a top-up prompt and never POSTs the narrative", async () => {
    wire({ priced: true, coins: 5, walletCoins: 0, canAfford: false }, null);
    renderReport();
    expect(await screen.findByTestId("palm-ai-topup")).toBeInTheDocument();
    expect(screen.queryByText("Your overview here.")).toBeNull();
    expect(vi.mocked(authedFetch).mock.calls.filter(isNarrativePost)).toHaveLength(0);
  });

  it("after a successful recharge, the reading is generated and rendered", async () => {
    wire({ priced: true, coins: 5, walletCoins: 0, canAfford: false }, { body: narrativeData });
    renderReport();
    const topup = await screen.findByTestId("palm-ai-topup");
    fireEvent.click(within(topup).getByRole("button"));
    fireEvent.click(await screen.findByTestId("recharge-success"));
    expect(await screen.findByText("Your overview here.")).toBeInTheDocument();
    expect(vi.mocked(authedFetch).mock.calls.filter(isNarrativePost)).toHaveLength(1);
  });

  it("on a provider error, shows a retry control and no reading", async () => {
    wire({ priced: true, coins: 5, walletCoins: 20, canAfford: true }, { body: null, status: 502 });
    renderReport();
    expect(await screen.findByTestId("palm-ai-retry")).toBeInTheDocument();
    expect(screen.queryByText("Your overview here.")).toBeNull();
    // retry re-issues the POST
    fireEvent.click(screen.getByTestId("palm-ai-retry"));
    await waitFor(() => expect(vi.mocked(authedFetch).mock.calls.filter(isNarrativePost).length).toBeGreaterThanOrEqual(2));
  });
});
