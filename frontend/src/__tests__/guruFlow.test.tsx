import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// The server writes the whole reply (screening, daily limit, verses, chart, prompt and checks): askGuru is MOCKED so the chat page is tested without a server.
// The sidebar memory switch loads saved settings; stubbed so it never makes a real request here.
vi.mock("@/lib/innerVoiceState", () => ({
  // Plain functions, not vi.fn(), so mock resets between tests cannot clear them.
  fetchInnerVoiceState: async () => ({ profile: { memoryOn: true, memory: "" }, history: [], done: [] }),
  setGuruMemory: async () => ({ memoryOn: true, memory: "" }),
  clearGuruMemory: async () => ({ memoryOn: true, memory: "" }),
}));
// The sidebar lists saved chats; stubbed so no real request is made.
vi.mock("@/lib/authClient", async (orig) => ({ ...(await orig<object>()), authRequest: async () => ({ items: [] }) }));
vi.mock("@/lib/guruChat", async (orig) => ({ ...(await orig<object>()), askGuru: vi.fn() }));
vi.mock("@/lib/dailyChatLimit", async (orig) => ({ ...(await orig<object>()), fetchDailyChatStatus: vi.fn() }));
vi.mock("@/features/auth/components/GoogleAuthButton", () => ({ GoogleAuthButton: () => <button type="button">Google</button> }));

import InnerVoiceChat from "@/pages/InnerVoiceChat";
import SignInPrompt from "@/components/SignInPrompt";
import AskDivyaSection from "@/features/guru/AskDivyaSection";
import { askGuru } from "@/lib/guruChat";
import { fetchDailyChatStatus } from "@/lib/dailyChatLimit";
import { useDailyChatLimitStore } from "@/store/dailyChatLimitStore";
import { useAuthStore } from "@/store/authStore";
import { useSignInPrompt } from "@/lib/authedFetch";
import { saveHandoff, takeHandoff } from "@/lib/guruHandoff";
import { ASTROLOGERS } from "@/data/astrologers";
import { guruTiming } from "@/lib/guruTiming";

beforeAll(() => {
  class IO {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() { return []; }
  }
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = IO;
  window.scrollTo = () => {};
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as never;
  Element.prototype.scrollIntoView = () => {};
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({}, { get: () => () => ({}), set: () => true })) as never;
});

const signIn = () => useAuthStore.setState({ user: { id: "u1" } as never, accessToken: "tok", refreshToken: "ref", isAuthenticated: true });
const signOut = () => useAuthStore.setState({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
const turn = (message: string) => ({ action: "REPLY" as const, turn: { type: "gathering" as const, message }, session: null });
const reply = turn("Here is a thoughtful reply.");

// The tests run without the visual waits; the timing tests below set their own values.
const REAL_TIMING = { ...guruTiming };
const fastTiming = () => Object.assign(guruTiming, { searchMinMs: 0, typingMinMs: 0, typingPerCharMs: 0, typingMaxMs: 0 });

beforeEach(() => {
  // No real requests: with a backend running locally, a refused one would sign the test user out.
  vi.stubGlobal("fetch", async () => new Response("{}", { status: 404 }));
  fastTiming();
  vi.clearAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  useSignInPrompt.setState({ open: false, pending: null });
  signOut();
  vi.mocked(askGuru).mockResolvedValue(reply);
  vi.mocked(fetchDailyChatStatus).mockResolvedValue({ status: "NOT_STARTED", allowed: true, remainingSeconds: 0, startedAt: null, expiresAt: null, nextAvailableAt: null });
  useDailyChatLimitStore.getState().setSession({ status: "NOT_STARTED", allowed: true, remainingSeconds: 0, startedAt: null, expiresAt: null, nextAvailableAt: null });
});

describe("handoff storage", () => {
  it("is read once, only for the same user, and not after it expires", () => {
    signIn();
    saveHandoff({ question: "q?", feature: "tarot", featureName: "Tarot Drishti", context: "ctx" });
    expect(takeHandoff()?.question).toBe("q?");
    expect(takeHandoff()).toBeNull(); // consumed

    saveHandoff({ question: "q?", feature: "tarot", featureName: "Tarot Drishti", context: "ctx" });
    useAuthStore.setState({ user: { id: "someone-else" } as never });
    expect(takeHandoff()).toBeNull(); // another account never sees it

    useAuthStore.setState({ user: { id: "u1" } as never });
    saveHandoff({ question: "old", feature: "x", featureName: "X", context: "" });
    const stored = JSON.parse(sessionStorage.getItem("guru:handoff")!);
    sessionStorage.setItem("guru:handoff", JSON.stringify({ ...stored, at: Date.now() - 31 * 60 * 1000 }));
    expect(takeHandoff()).toBeNull();
  });
});

const Where = () => <span data-testid="where">{useLocation().pathname}</span>;
const mountAsk = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/birth-chart"]}>
        <SignInPrompt />
        <Where />
        <Routes>
          <Route path="/birth-chart" element={<AskDivyaSection feature="birthChart" context="Chandra Rashi: Karka" />} />
          <Route path="/inner-voice/chat" element={<div>chat page</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("Need More Guidance? box", () => {
  it("shows the approved wording", () => {
    mountAsk();
    expect(screen.getByRole("heading", { name: "Need More Guidance?" })).toBeInTheDocument();
    expect(screen.getByText("Have more questions about your reading? Connect with Divya Margdarshak for deeper guidance.")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Ask a question about your result...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ask Divya" })).toBeInTheDocument();
  });

  it("validates an empty question", () => {
    signIn();
    mountAsk();
    fireEvent.click(screen.getByRole("button", { name: "Ask Divya" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Please write your question first.");
    expect(screen.getByTestId("where")).toHaveTextContent("/birth-chart");
  });

  it("signed in: goes to Divya Margdarshak carrying the question and result summary", () => {
    signIn();
    mountAsk();
    fireEvent.change(screen.getByPlaceholderText("Ask a question about your result..."), { target: { value: "What does my Moon sign mean?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask Divya" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/inner-voice/chat");
    expect(window.location.search).toBe(""); // nothing in the URL
    expect(takeHandoff()).toMatchObject({ question: "What does my Moon sign mean?", feature: "birthChart", context: "Chandra Rashi: Karka" });
  });

  it("signed out: opens the central sign-in gate, keeps the question, and continues after login", async () => {
    mountAsk();
    fireEvent.change(screen.getByPlaceholderText("Ask a question about your result..."), { target: { value: "What does my Moon sign mean?" } });
    fireEvent.click(screen.getByRole("button", { name: "Ask Divya" }));
    expect(await screen.findByTestId("signin-gate")).toBeInTheDocument();
    expect(screen.getByTestId("where")).toHaveTextContent("/birth-chart");
    expect(sessionStorage.getItem("guru:handoff")).toBeNull(); // nothing carried over before login
    expect(screen.getByPlaceholderText("Ask a question about your result...")).toHaveValue("What does my Moon sign mean?");

    act(() => signIn());
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/inner-voice/chat"));
    expect(takeHandoff()?.question).toBe("What does my Moon sign mean?");
  });
});

const mountChat = async () => {
  const view = render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/inner-voice/chat"]}>
        <SignInPrompt />
        <InnerVoiceChat />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  // The page first restores any saved conversation (a loader, never an empty-chat flash); wait for that to settle.
  await waitFor(() => expect(screen.queryByTestId("guru-restoring")).toBeNull());
  return view;
};

/** Mounts the chat. The one guide is there at once: there is nothing to search for. */
const mountReady = async () => {
  await mountChat();
  await screen.findByTestId("guru-header");
};

describe("Divya Margdarshak conversation", () => {
  const handoff = { question: "Will Saturn affect my career?", feature: "birthChart", featureName: "Janma Kundali", context: "Chandra Rashi: Karka. Lagna: Vrishabha." };

  it("has one AI guide from the start: no search, no changing profile, no invented identity or statistics", async () => {
    signIn();
    await mountReady();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/Rameshwar|Pandit Ji|40\+|120K|12K\+ Reviews|Online · Available|Searching for/);
    expect(screen.getByTestId("guru-header")).toHaveTextContent("Divya Margdarshak");
    expect(screen.getByTestId("guru-header")).toHaveTextContent("AI");
    for (const id of ["searching-guru", "persona-card", "persona-header"]) expect(screen.queryByTestId(id)).toBeNull();
    for (const a of ASTROLOGERS) expect(text).not.toContain(a.name);
  });

  it("signed in: answers a handoff question once, with the result context and no prompt text", async () => {
    signIn();
    saveHandoff(handoff);
    await mountChat();
    expect(await screen.findByText("Here is a thoughtful reply.", {}, { timeout: 4000 })).toBeInTheDocument();
    expect(askGuru).toHaveBeenCalledTimes(1);
    const [ask] = vi.mocked(askGuru).mock.calls[0];
    expect(ask.message).toBe("Will Saturn affect my career?");
    expect(ask.handoff?.context).toContain("Chandra Rashi: Karka. Lagna: Vrishabha.");
    expect(ask.handoff?.featureName).toContain("Janma Kundali");
    expect(JSON.stringify(ask)).not.toMatch(/You are|Lean your guidance/); // no prompt text leaves the browser
    expect(screen.getByText("Will Saturn affect my career?")).toBeInTheDocument();
    expect(screen.getByTestId("result-context-note")).toHaveTextContent("Janma Kundali");
  });

  it("a follow-up still sends the context and the earlier messages", async () => {
    signIn();
    saveHandoff(handoff);
    await mountChat();
    await screen.findByText("Here is a thoughtful reply.", {}, { timeout: 4000 });
    const box = screen.getByLabelText("Message Divya Margdarshak");
    fireEvent.change(box, { target: { value: "And what about relationships?" } });
    fireEvent.keyDown(box, { key: "Enter" });
    await waitFor(() => expect(askGuru).toHaveBeenCalledTimes(2));
    expect(vi.mocked(askGuru).mock.calls[1][0].handoff?.context).toContain("Chandra Rashi: Karka");
    expect(vi.mocked(askGuru).mock.calls[1][0].history.length).toBeGreaterThan(0);
  });

  it("signed out: nothing is sent before login; after login the question is answered once", async () => {
    saveHandoff(handoff);
    await mountChat();
    expect(await screen.findByTestId("signin-gate")).toBeInTheDocument();
    expect(askGuru).not.toHaveBeenCalled();
    expect(screen.queryByText("Here is a thoughtful reply.")).toBeNull();

    act(() => signIn());
    expect(await screen.findByText("Here is a thoughtful reply.", {}, { timeout: 4000 })).toBeInTheDocument();
    expect(askGuru).toHaveBeenCalledTimes(1);
  });

  it("without a handoff nothing is sent and the welcome screen has no FAQ", async () => {
    signIn();
    await mountReady();
    expect(askGuru).not.toHaveBeenCalled();
    expect(screen.queryByText("What kinds of questions can I ask?")).toBeNull();
    expect(screen.queryByText(/frequently asked/i)).toBeNull();
  });
});

describe("redesigned welcome screen", () => {
  beforeEach(() => {
    useAuthStore.setState({ user: { id: "u1", firstName: "Asha", lastName: "Verma" } as never, accessToken: "tok", refreshToken: "ref", isAuthenticated: true });
  });

  it("greets the signed-in user by name with the quote, and shows one frame with five topics and the composer", async () => {
    await mountReady();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Namaste, Asha Verma");
    expect(screen.getByTestId("guru-quote")).toHaveTextContent("Trust the universe. Your karma guides you, and your inner voice shows the way.");
    const frame = screen.getByTestId("guru-frame");
    const topics = within(frame).getAllByRole("radio").map((r) => r.textContent);
    expect(topics).toEqual(["Career & Finance", "Relationships", "Health", "Spiritual Growth", "Life Path"]);
    expect(within(frame).getByPlaceholderText("Ask Divya Margdarshak anything...")).toBeInTheDocument();
    expect(within(frame).getByRole("button", { name: "Send message" })).toBeDisabled();
  });

  it("removes the feature pills, the three tabs, and ordinary emoji", async () => {
    await mountReady();
    for (const t of ["Vedic Astrology", "Palm Reading", "Kundli", "Numerology", "Consultation Mode", "Voice Consultation Mode"]) {
      expect(screen.queryByRole("button", { name: t })).toBeNull();
    }
    expect(screen.queryByRole("tab")).toBeNull();
    expect(document.body.textContent).not.toMatch(/bAIb/);
    expect(document.body.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  }, 20000);

  it("a topic has a clear selected state, offers starters, and steers the answer without adding facts", async () => {
    await mountReady();
    const career = screen.getByRole("radio", { name: "Career & Finance" });
    expect(career).toHaveAttribute("aria-checked", "false");
    fireEvent.click(career);
    expect(career).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(screen.getByTestId("topic-starters")).getAllByRole("button")[0]);
    const box = screen.getByLabelText("Message Divya Margdarshak") as HTMLTextAreaElement;
    expect(box.value).toMatch(/career/i);

    fireEvent.keyDown(box, { key: "Enter" });
    await waitFor(() => expect(askGuru).toHaveBeenCalledTimes(1), { timeout: 4000 });
    expect(vi.mocked(askGuru).mock.calls[0][0].topicId).toBe("career");
  });

  it("clicking the selected topic again clears it", async () => {
    await mountReady();
    const rel = screen.getByRole("radio", { name: "Relationships" });
    fireEvent.click(rel);
    fireEvent.click(rel);
    expect(rel).toHaveAttribute("aria-checked", "false");
    expect(screen.queryByTestId("topic-starters")).toBeNull();
  });
});

describe("back button", () => {
  beforeEach(() => signIn());

  it("is on the header and returns to the parent page when there is no earlier page", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={["/inner-voice/chat"]}>
          <Routes>
            <Route path="/inner-voice/chat" element={<InnerVoiceChat />} />
            <Route path="/inner-voice" element={<div>Know Your Karma page</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Go back" }));
    expect(await screen.findByText("Know Your Karma page")).toBeInTheDocument();
  });
});

describe("typing indicator", () => {
  it("shows '<Guru> is typing' after a message is sent, and the reply only arrives after a short moment", async () => {
    signIn();
    await mountReady();
    Object.assign(guruTiming, { typingMinMs: 600, typingPerCharMs: 0, typingMaxMs: 600 });
    const name = "Divya Margdarshak";
    const box = screen.getByLabelText("Message Divya Margdarshak");
    fireEvent.change(box, { target: { value: "Hello" } });
    fireEvent.keyDown(box, { key: "Enter" });
    const typing = await screen.findByTestId("guru-typing");
    expect(typing).toHaveTextContent(`${name} is typing`);
    expect(screen.queryByText("Here is a thoughtful reply.")).toBeNull(); // the answer is held back although it is ready
    expect(await screen.findByText("Here is a thoughtful reply.", {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByTestId("guru-typing")).toBeNull();
  });
});

describe("typing timing", () => {
  beforeEach(() => signIn());
  afterAll(() => Object.assign(guruTiming, REAL_TIMING));

  it("the real defaults are 1 to 5 seconds of typing", () => {
    expect(REAL_TIMING.typingMinMs).toBe(1000);
    expect(REAL_TIMING.typingMaxMs).toBe(5000);
  });

  it("the reply waits for the typing time, but the request itself is sent immediately", async () => {
    await mountReady();
    Object.assign(guruTiming, { typingMinMs: 700, typingPerCharMs: 0, typingMaxMs: 700 });
    const box = screen.getByLabelText("Message Divya Margdarshak");
    fireEvent.change(box, { target: { value: "Hello" } });
    const t0 = Date.now();
    fireEvent.keyDown(box, { key: "Enter" });
    await waitFor(() => expect(askGuru).toHaveBeenCalledTimes(1), { timeout: 300 }); // sent at once, not after the animation
    expect(await screen.findByTestId("guru-typing")).toBeInTheDocument();
    expect(screen.queryByText("Here is a thoughtful reply.")).toBeNull(); // ready, but held until the typing time is over
    await screen.findByText("Here is a thoughtful reply.", {}, { timeout: 3000 });
    expect(Date.now() - t0).toBeGreaterThanOrEqual(650);
    expect(screen.queryByTestId("guru-typing")).toBeNull();
  });

  it("a slow reply is shown as soon as it arrives, with no extra wait added", async () => {
    await mountReady();
    Object.assign(guruTiming, { typingMinMs: 200, typingPerCharMs: 0, typingMaxMs: 200 });
    vi.mocked(askGuru).mockImplementation(() => new Promise((r) => setTimeout(() => r(turn("Slow but real answer.")), 900)));
    const box = screen.getByLabelText("Message Divya Margdarshak");
    fireEvent.change(box, { target: { value: "Hello" } });
    const t0 = Date.now();
    fireEvent.keyDown(box, { key: "Enter" });
    await screen.findByText("Slow but real answer.", {}, { timeout: 3000 });
    expect(Date.now() - t0).toBeLessThan(1500); // about 900 ms, not 900 + 200
  });

  it("an API failure clears the typing indicator at once and offers Try again, with no invented answer", async () => {
    await mountReady();
    Object.assign(guruTiming, { typingMinMs: 3000, typingPerCharMs: 0, typingMaxMs: 3000 });
    vi.mocked(askGuru).mockRejectedValueOnce(new (await import("@/lib/guruChat")).GuruChatError("Divya Margdarshak is unavailable right now. Please try again in a moment."));
    const box = screen.getByLabelText("Message Divya Margdarshak");
    fireEvent.change(box, { target: { value: "Hello" } });
    const t0 = Date.now();
    fireEvent.keyDown(box, { key: "Enter" });
    await screen.findByText(/unavailable right now/, {}, { timeout: 1500 });
    expect(Date.now() - t0).toBeLessThan(1500); // did not wait for the 3 s typing time
    expect(screen.queryByTestId("guru-typing")).toBeNull();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.queryByText("Here is a thoughtful reply.")).toBeNull();
  });
});

// Verses, stories and the calendar are chosen on the server: see backend/src/modules/guru/__tests__/guru.test.ts.

describe("screened messages and the daily limit", () => {
  beforeEach(() => signIn());
  const sendText = async (text: string) => {
    const box = screen.getByLabelText("Message Divya Margdarshak");
    fireEvent.change(box, { target: { value: text } });
    fireEvent.keyDown(box, { key: "Enter" });
  };

  it("a screened message shows the fixed reply and is not sent as history next time", async () => {
    vi.mocked(askGuru).mockResolvedValueOnce({ action: "OFF_TOPIC", reply: "I can only help with astrology and spiritual questions." });
    await mountReady();
    await sendText("write me python code");
    expect(await screen.findByText("I can only help with astrology and spiritual questions.", {}, { timeout: 3000 })).toBeInTheDocument();
    await sendText("ok, my career then");
    await waitFor(() => expect(askGuru).toHaveBeenCalledTimes(2), { timeout: 3000 });
    expect(vi.mocked(askGuru).mock.calls[1][0].history).toEqual([]);
  });

  it("when the daily time is used up, nothing is added and the message goes back into the box", async () => {
    const { DailyChatLimitError } = await import("@/lib/dailyChatLimit");
    vi.mocked(askGuru).mockRejectedValueOnce(new DailyChatLimitError("Your daily AI astrology chat limit has been reached.", null));
    await mountReady();
    await sendText("guide me with my career");
    await waitFor(() => expect((screen.getByLabelText("Message Divya Margdarshak") as HTMLTextAreaElement).value).toBe("guide me with my career"), { timeout: 3000 });
    expect(screen.queryByText("guide me with my career", { selector: "p" })).toBeNull();
  });
});

describe("answer formatting", () => {
  it("shows **bold** section headings as bold text, not as asterisks", async () => {
    signIn();
    vi.mocked(askGuru).mockResolvedValue(turn("**What this means**\nWe can only do our best.\n\n**Remember**\nEvery honest effort counts."));
    await mountReady();
    const box = screen.getByLabelText("Message Divya Margdarshak");
    fireEvent.change(box, { target: { value: "Hello" } });
    fireEvent.keyDown(box, { key: "Enter" });
    const heading = await screen.findByText("What this means", {}, { timeout: 3000 });
    expect(heading.tagName).toBe("STRONG");
    expect(document.body.textContent).not.toContain("**");
  });
});
