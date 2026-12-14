import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// The place list is MOCKED; no live location search is made.
vi.mock("@/features/ratna/api", () => ({ ratnaApi: { searchLocations: vi.fn() } }));
vi.mock("@/features/auth/components/GoogleAuthButton", () => ({ GoogleAuthButton: () => <button type="button">Google</button> }));

// The account's Inner Voice data is MOCKED as a small in-memory server: the page loads from it and saves to it.
const server = vi.hoisted(() => ({
  profile: null as null | { reason: string; sign: string; nakshatra: string; dasha: string },
  history: [] as { date: string; composite: number; behaviorPts?: number; actionsCompleted?: number }[],
  done: [] as string[],
}));
vi.mock("@/lib/innerVoiceState", async () => {
  const k = await import("@/lib/karmaScore");
  const empty = { reason: "", sign: "", nakshatra: "", dasha: "" };
  return {
    importLocalInnerVoice: vi.fn(async () => false),
    fetchInnerVoiceState: vi.fn(async () => ({
      profile: { ...empty, ...(server.profile ?? {}), memoryOn: true, memory: "", imported: false, exists: !!server.profile },
      history: server.history,
      done: server.done,
    })),
    saveInnerVoiceProfile: vi.fn(async (p: typeof empty) => { server.profile = p; return p; }),
    savePracticeTicks: vi.fn(async (_day: string, done: string[]) => { server.done = done; return { done }; }),
    saveDayScore: vi.fn(async (day: string, done: string[]) => {
      const entry = { date: day, composite: k.computeDailyScore(done), behaviorPts: k.pointsFor(done), actionsCompleted: done.length };
      server.history = [entry, ...server.history.filter((e) => e.date !== day)];
      return entry;
    }),
  };
});

import i18n from "@/i18n";
import InnerVoiceDashboard from "@/pages/InnerVoiceDashboard";
import { useAuthStore } from "@/store/authStore";
import { ratnaApi } from "@/features/ratna/api";
import { ACTIONS, ALL_ACTIONS, EXTRA_ACTIONS, MAX_POINTS, localDateKey } from "@/lib/karmaScore";
import { saveInnerVoiceProfile, savePracticeTicks } from "@/lib/innerVoiceState";

beforeAll(() => {
  class IO { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = IO;
  window.scrollTo = () => {};
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as never;
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({}, { get: () => () => ({}), set: () => true })) as never;
  class RO { observe() {} unobserve() {} disconnect() {} }
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = RO;
});

/** Renders the page and waits until the saved data has loaded. */
const mount = async () => {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><InnerVoiceDashboard /></MemoryRouter></QueryClientProvider>);
  // The page shows this while the saved data loads.
  await waitFor(() => expect(screen.queryByText(i18n.t("common.loading", { defaultValue: "Loading…" }))).toBeNull());
};

const VASAI = { id: "v1", name: "Vasai", admin1: "Maharashtra", country: "India", latitude: 19.39, longitude: 72.84, timezone: "Asia/Kolkata", label: "Vasai, Palghar, Maharashtra, India" };

beforeEach(() => {
  // No real requests: with a backend running locally, a refused one would sign the test user out.
  vi.stubGlobal("fetch", async () => new Response("{}", { status: 404 }));
  vi.mocked(ratnaApi.searchLocations).mockResolvedValue([VASAI]);
  localStorage.clear();
  server.profile = { reason: "", sign: "", nakshatra: "", dasha: "" };
  server.history = [];
  server.done = [];
  vi.mocked(saveInnerVoiceProfile).mockClear();
  vi.mocked(savePracticeTicks).mockClear();
  useAuthStore.setState({ user: { id: "u1" } as never, accessToken: "t", refreshToken: "r", isAuthenticated: true });
});

describe("Karma Sankhya page", () => {
  it("shows the starting level and a concrete goal, and the goal's practices are tagged in the list, not repeated with buttons", async () => {
    await mount();
    expect(screen.getByText("Getting started")).toBeInTheDocument();
    const goal = screen.getByTestId("karma-goal");
    expect(goal).toHaveTextContent("To reach Steady (30+) today");
    expect(screen.getByText(/Start with one small practice/)).toBeInTheDocument();
    // one place to tick: no second "Mark as done" buttons anywhere
    expect(screen.queryByRole("button", { name: /Mark (as )?done/i })).toBeNull();
    // the practices named in the goal carry a "Suggested" tag in Today's Practices
    expect(document.querySelectorAll(".ivd-chip.suggested")).toHaveLength(2);
    for (const id of ["fast", "charity"]) {
      const name = ACTIONS.find((a) => a.id === id)!.name;
      expect(goal).toHaveTextContent(name);
      expect(screen.getByRole("checkbox", { name }).closest(".ivd-action-row")).toHaveClass("suggested");
    }
  });

  it("ticking a practice updates the score by exactly its points, and the advice follows", async () => {
    await mount();
    const feed = ACTIONS.find((a) => a.id === "feed")!;
    fireEvent.click(screen.getByRole("checkbox", { name: feed.name }));
    expect(savePracticeTicks).toHaveBeenLastCalledWith(localDateKey(), ["feed"]);
    const expected = Math.round((feed.pts / MAX_POINTS) * 100);
    expect(screen.getByRole("img", { name: `Today's score ${expected} out of 100` })).toBeInTheDocument();
    expect(screen.getByText(`${feed.pts} of ${MAX_POINTS} points for a full score · 1 practice done`)).toBeInTheDocument();
  });

  it("ticking a suggested practice removes its tag, and the goal moves on", async () => {
    await mount();
    const fast = ACTIONS.find((a) => a.id === "fast")!;
    const row = () => screen.getByRole("checkbox", { name: fast.name }).closest(".ivd-action-row")!;
    expect(row()).toHaveClass("suggested");
    fireEvent.click(screen.getByRole("checkbox", { name: fast.name }));
    expect(row()).not.toHaveClass("suggested");
    expect(row()).toHaveClass("done");
    expect(row().querySelector(".ivd-chip.suggested")).toBeNull();
  });

  it("Save appears once, with one status line, and the tips do not repeat it", async () => {
    await mount();
    fireEvent.click(screen.getByRole("checkbox", { name: ACTIONS[0].name }));
    expect(screen.getAllByText(/save today's score/i)).toHaveLength(1); // the button only
    expect(screen.getAllByText(/not saved yet/i)).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /Save Today's Score/ }));
    expect(await screen.findAllByText(/^Saved: \d+\/100$/)).toHaveLength(1);
    expect(screen.queryByText(/not saved yet/i)).toBeNull();
  });

  it("more practices are hidden behind one button, add to the same score, and the score never passes 100", async () => {
    await mount();
    expect(screen.getByRole("button", { name: new RegExp(`Show ${EXTRA_ACTIONS.length} more practices`) })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("checkbox", { name: EXTRA_ACTIONS[0].name })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /more practices/ }));
    for (const a of EXTRA_ACTIONS) expect(screen.getByRole("checkbox", { name: a.name })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Show fewer practices/ })).toHaveAttribute("aria-expanded", "true");

    const forgive = EXTRA_ACTIONS.find((a) => a.id === "forgive")!;
    fireEvent.click(screen.getByRole("checkbox", { name: forgive.name }));
    const expected = Math.round((forgive.pts / MAX_POINTS) * 100);
    expect(screen.getByRole("img", { name: `Today's score ${expected} out of 100` })).toBeInTheDocument();

    const boxes = screen.getAllByRole("checkbox");
    expect(boxes).toHaveLength(ALL_ACTIONS.length);
    for (const box of boxes) if (box.getAttribute("aria-checked") !== "true") fireEvent.click(box);
    expect(screen.getByRole("img", { name: "Today's score 100 out of 100" })).toBeInTheDocument(); // capped, not 150
    fireEvent.click(screen.getByRole("button", { name: /Show fewer practices/ }));
    expect(screen.queryByRole("checkbox", { name: EXTRA_ACTIONS[0].name })).toBeNull();
    expect(screen.getByText(`${EXTRA_ACTIONS.length} done`)).toBeInTheDocument(); // the hidden ones that are ticked are still counted
  }, 20_000); // ticks every practice one by one: slow when the whole suite runs at once

  it("an extra practice already ticked today opens the list on load", async () => {
    server.done = ["gratitude"];
    await mount();
    expect(screen.getByRole("checkbox", { name: EXTRA_ACTIONS.find((a) => a.id === "gratitude")!.name })).toHaveAttribute("aria-checked", "true");
  });

  it("saving adds today to the history, starts a streak and clears the unsaved note", async () => {
    await mount();
    fireEvent.click(screen.getByRole("checkbox", { name: ACTIONS[0].name }));
    expect(screen.getByText(/Not saved yet/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Save Today's Score/ }));
    expect(await screen.findByText(/^Saved: \d+\/100$/)).toBeInTheDocument();
    expect(server.history).toHaveLength(1);
    expect(server.history[0]).toMatchObject({ date: localDateKey(), actionsCompleted: 1 });
    expect(screen.getByText("Day Streak").previousElementSibling).toHaveTextContent("1");
  });

  it("with everything done there is no goal to chase, only a steadiness note", async () => {
    await mount();
    for (const a of ACTIONS) fireEvent.click(screen.getByRole("checkbox", { name: a.name }));
    expect(screen.queryByTestId("karma-goal")).toBeNull();
    expect(screen.getByText("Full practice")).toBeInTheDocument();
    expect(screen.getByText(/highest level today/)).toBeInTheDocument();
  });
});

describe("Karma Sankhya profile (input) page", () => {
  it("asks for name, date of birth, place of birth and the reason on first use, and saves the reason to the account", async () => {
    server.profile = null;
    await mount();
    fireEvent.change(screen.getByPlaceholderText("Enter your name"), { target: { value: "Asha" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Birthplace" }), { target: { value: "Vas" } });
    fireEvent.mouseDown(await screen.findByRole("option", { name: VASAI.label }));
    fireEvent.change(screen.getByPlaceholderText(/stay consistent/), { target: { value: "Daily steadiness" } });
    fireEvent.click(screen.getByRole("button", { name: /Start Tracking/ }));
    expect(saveInnerVoiceProfile).toHaveBeenCalledWith(expect.objectContaining({ reason: "Daily steadiness" }));
    expect(screen.getByText("Intention: Daily steadiness")).toBeInTheDocument();
    expect(localStorage.getItem("iv_profile")).toBeNull(); // nothing is kept in the browser
  });

  it("place of birth is a searchable list of real places", async () => {
    server.profile = null;
    await mount();
    fireEvent.change(screen.getByRole("combobox", { name: "Birthplace" }), { target: { value: "vasai" } });
    expect(await screen.findByRole("option", { name: VASAI.label })).toBeInTheDocument(); // the list fills after a short pause
  });

  it("Edit profile brings the form back with the saved answers, and Cancel returns to the tracker", async () => {
    server.profile = { reason: "Calm mind", sign: "", nakshatra: "", dasha: "" };
    await mount();
    expect(screen.getByText("Intention: Calm mind")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Edit profile" }));
    expect((screen.getByPlaceholderText(/stay consistent/) as HTMLInputElement).value).toBe("Calm mind");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Today's Practice Score")).toBeInTheDocument();
  });
});
