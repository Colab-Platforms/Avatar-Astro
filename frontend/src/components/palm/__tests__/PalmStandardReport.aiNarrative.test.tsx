import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

vi.mock("@/lib/authedFetch", () => ({ authedFetch: vi.fn() }));
// Keep the heavy palm-photo SVG out of the test; the report still imports PALM_LINES from here.
vi.mock("../PalmPhoto", () => ({
  PALM_LINES: ["heart", "head", "life", "fate"],
  PalmPhoto: () => <div data-testid="palm-photo" />,
}));
vi.mock("@/features/wallet/components/RechargeModal", () => ({
  default: ({ open }: { open: boolean }) => (open ? <div data-testid="recharge-modal" /> : null),
}));

import { authedFetch } from "@/lib/authedFetch";
import { PalmStandardReport } from "../PalmStandardReport";

const okJson = (data: unknown, status = 200) => ({ ok: status < 400, status, json: async () => ({ success: status < 400, data }) });

const photo = { url: "x", enhancedUrl: "x", width: 10, height: 10, frame: { geometry: {
  handType: "Earth", palmWidthToLengthRatio: 0.7, thumbAngleDeg: 40, fingerLengthRatios: { index: 0.9, middle: 1, ring: 0.95, pinky: 0.75 },
} } } as any;
const observation = { schemaVersion: "palm-obs@1.0.0", handedness: "Right", lines: {} } as any;
const report = {
  generatedBy: "deterministic-rule-engine", usedLLM: false,
  versions: { observationSchema: "palm-obs@1.0.0", ruleCatalogue: "palm-rules@3.0.0", engine: "palm-engine@1.1.0" },
  handednessInPhoto: "Right", observedLines: {}, sections: [], uncertainObservations: [],
  unsupportedFeatures: [], unsupportedFeaturesHi: [], conflictsNoted: [], schoolsApplied: ["western-classical"],
  sources: [], limitations: [], limitationsHi: [],
} as any;

const renderReport = () => render(<PalmStandardReport report={report} photo={photo} observation={observation} onRetake={() => {}} onEdit={() => {}} />);

const narrativeData = { usedLLM: true, narrative: { overview: "Your overview here.", sections: [{ title: "Mind", body: "focused thinking" }], closing: "Go gently." } };

describe("PalmStandardReport AI narrative", () => {
  beforeEach(() => { vi.mocked(authedFetch).mockReset(); });

  it("labels the button with the coin cost from the price read", async () => {
    vi.mocked(authedFetch).mockResolvedValueOnce(okJson({ priced: true, coins: 5, walletCoins: 20, canAfford: true }) as any);
    renderReport();
    const btn = await screen.findByTestId("palm-ai-generate");
    await waitFor(() => expect(btn).toHaveTextContent(/5 coins/i));
  });

  it("renders the AI reading after a successful generate", async () => {
    vi.mocked(authedFetch)
      .mockResolvedValueOnce(okJson({ priced: true, coins: 5, walletCoins: 20, canAfford: true }) as any)
      .mockResolvedValueOnce(okJson(narrativeData) as any);
    renderReport();
    const btn = await screen.findByTestId("palm-ai-generate");
    fireEvent.click(btn);
    expect(await screen.findByText("Your overview here.")).toBeInTheDocument();
    expect(screen.getByText("Mind")).toBeInTheDocument();
  });

  it("opens the recharge modal on a 403", async () => {
    vi.mocked(authedFetch)
      .mockResolvedValueOnce(okJson({ priced: true, coins: 5, walletCoins: 0, canAfford: false }) as any)
      .mockResolvedValueOnce(okJson(null, 403) as any);
    renderReport();
    fireEvent.click(await screen.findByTestId("palm-ai-generate"));
    expect(await screen.findByTestId("recharge-modal")).toBeInTheDocument();
    expect(screen.queryByText("Your overview here.")).not.toBeInTheDocument();
  });

  it("shows an error and no reading on a 502", async () => {
    vi.mocked(authedFetch)
      .mockResolvedValueOnce(okJson({ priced: true, coins: 5, walletCoins: 20, canAfford: true }) as any)
      .mockResolvedValueOnce(okJson(null, 502) as any);
    renderReport();
    fireEvent.click(await screen.findByTestId("palm-ai-generate"));
    await waitFor(() => expect(screen.getByTestId("palm-ai-error")).toBeInTheDocument());
    expect(screen.queryByText("Your overview here.")).not.toBeInTheDocument();
  });
});
