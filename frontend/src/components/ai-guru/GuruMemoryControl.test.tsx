import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import GuruMemoryControl from "./GuruMemoryControl";
import { useAuthStore } from "@/store/authStore";
import { fetchInnerVoiceState } from "@/lib/innerVoiceState";

vi.mock("@/lib/innerVoiceState", () => ({
  fetchInnerVoiceState: vi.fn(),
  setGuruMemory: vi.fn(),
  clearGuruMemory: vi.fn(),
}));

describe("Guru memory switch", () => {
  beforeEach(() => {
    useAuthStore.setState({ isAuthenticated: true } as never);
    vi.mocked(fetchInnerVoiceState).mockReset();
  });

  it("is shown off, and still shown with an error, when the saved settings cannot be loaded", async () => {
    vi.mocked(fetchInnerVoiceState).mockRejectedValue(new Error("down"));
    render(<GuruMemoryControl />);
    const sw = await screen.findByRole("switch");
    expect(sw).not.toBeChecked();
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(sw).not.toBeDisabled();
  });

  it("is off for a user with no saved profile", async () => {
    vi.mocked(fetchInnerVoiceState).mockResolvedValue({ profile: { memoryOn: false, memory: "" }, history: [], done: [] } as never);
    render(<GuruMemoryControl />);
    await waitFor(() => expect(screen.getByRole("switch")).not.toBeDisabled());
    expect(screen.getByRole("switch")).not.toBeChecked();
  });
});
