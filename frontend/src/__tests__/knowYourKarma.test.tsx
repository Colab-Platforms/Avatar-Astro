import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// The knowledge base and accuracy log are separate services; without these mocks the test would make real requests.
vi.mock("@/lib/accuracyReport", () => ({ logRejection: vi.fn() }));
vi.mock("@/lib/knowledge", async (orig) => ({ ...(await orig<object>()), relatedVerse: vi.fn().mockResolvedValue(null) }));
vi.mock("@/lib/authedFetch", async (orig) => ({ ...(await orig<object>()), authedFetch: vi.fn() }));
// Saved scores and the daily reading have their own tests; here they stay empty so only the Karma guide makes requests.
vi.mock("@/lib/innerVoiceState", () => ({
  importLocalInnerVoice: vi.fn().mockResolvedValue(false),
  fetchInnerVoiceState: vi.fn().mockResolvedValue({ profile: {}, history: [], done: [] }),
  fetchDailyReading: vi.fn().mockRejectedValue(new Error("not in this test")),
}));
vi.mock("@/lib/karmaCalendar", async (orig) => ({ ...(await orig<object>()), fetchTodayCalendar: vi.fn() }));
vi.mock("@/features/auth/components/GoogleAuthButton", () => ({ GoogleAuthButton: () => <button type="button">Google</button> }));

import InnerVoice from "@/pages/InnerVoice";
import { authedFetch } from "@/lib/authedFetch";
import { fetchTodayCalendar, type TodayCalendar } from "@/lib/karmaCalendar";
import i18n, { setLanguage } from "@/i18n";
import { useAuthStore } from "@/store/authStore";

// All provider and calendar responses in this file are MOCKED.
const calendar: TodayCalendar = {
  date: "2026-11-02", place: "New Delhi, India", timezone: "Asia/Kolkata", reckonedAtLocal: "2026-11-02 17:46",
  vara: "Monday", paksha: "Krishna", masa: "Ashvina",
  tithi: { name: "Navami", numberInPaksha: 9, endsAtLocal: "Tue, 3 Nov 2026, 11:55" },
  nakshatra: { name: "Ashlesha", pada: 3 }, yoga: "Shukla", karana: "Taitila", sunrise: "06:33", sunset: "17:35", festivals: null, notes: [],
};
const reply = { thought: "Small habits shape how we feel.", action: "Say thank you to one person today.", remember: "You can begin again any time." };
const ok = (data: object) => Promise.resolve(new Response(JSON.stringify({ success: true, data }), { status: 200 }));

beforeAll(() => {
  class IO { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } }
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = IO;
  window.scrollTo = () => {};
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({}, { get: () => () => ({}), set: () => true })) as never;
});

const mount = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><InnerVoice /></MemoryRouter></QueryClientProvider>);

beforeEach(async () => {
  vi.clearAllMocks();
  localStorage.clear();
  await act(async () => { await setLanguage("en"); });
  useAuthStore.setState({ user: { id: "u1", firstName: "Asha" } as never, accessToken: "t", refreshToken: "r", isAuthenticated: true });
  vi.mocked(fetchTodayCalendar).mockResolvedValue(calendar);
  vi.mocked(authedFetch).mockImplementation(() => ok(reply));
});

describe("Inner Voice page", () => {
  it("no longer has the long explanation or the three How It Works cards", () => {
    mount();
    for (const t of [/how it works/i, "Share Your Situation", "Explore Your Karma Insights", "Reflect and Learn", /Explore the principles of karma/]) {
      expect(screen.queryByText(t)).toBeNull();
    }
  });

  it("opens with the karmic journey hero: eyebrow, heading, supporting text and the call to action", () => {
    mount();
    expect(screen.getByText("Your Journey. Your Karma.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Every Action Leaves an Imprint.");
    expect(screen.getByText(/Your thoughts, choices and actions shape the journey you walk/)).toBeInTheDocument();
    const cta = screen.getAllByRole("link", { name: /Explore Your Karma/ })[0];
    expect(cta.getAttribute("href")).toBe("#iv-chat");
    expect(document.body.textContent).not.toMatch(/Bhagavad Gita 2\.47|right to act, but not/);
    expect(document.querySelector(".iv-hero-eyebrow")).toBeNull();
  });

  it("tells the story in order: connected, the blueprint chat, three dimensions, break the pattern, then the FAQ", () => {
    mount();
    const order = [
      screen.getByRole("heading", { level: 2, name: "Everything Is Connected." }),
      screen.getByRole("heading", { level: 2, name: "Discover Your Karmic Blueprint." }),
      screen.getByRole("heading", { level: 3, name: "Sanchita Karma" }),
      screen.getByRole("heading", { level: 3, name: "Prarabdha Karma" }),
      screen.getByRole("heading", { level: 3, name: "Kriyamana Karma" }),
      screen.getByRole("heading", { level: 2, name: /Your past may influence your path\. Your present shapes what comes next\./ }),
      screen.getByTestId("feature-faq"),
    ];
    for (let i = 1; i < order.length; i++) expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const t of ["Thought", "Action", "Consequence"]) expect(screen.getByText(t)).toBeInTheDocument();
    for (const t of ["Accumulated karma.", "Karma unfolding in the present life.", "Karma created through present actions."]) expect(screen.getByText(t)).toBeInTheDocument();
  });

  it("keeps the existing quote above the chat", () => {
    mount();
    expect(screen.getByTestId("inner-voice-quote")).toHaveTextContent("Every kind thought and small good deed plants a seed for a better tomorrow.");
  });

  it("the four feature cards under the chat are gone", () => {
    mount();
    for (const name of ["Divya Margdarshak", "Karma Sankhya", "Bhavishya Marg", "Divya Shloka"]) {
      expect(screen.queryByRole("link", { name: new RegExp(name) })).toBeNull();
    }
    expect(document.querySelector(".iv-nav-grid")).toBeNull();
  });

  it("the page order is heading, quote, then the chat box", () => {
    mount();
    const quote = screen.getByTestId("inner-voice-quote");
    const chat = screen.getByRole("region", { name: "Know Your Karma guide" });
    expect(quote.compareDocumentPosition(chat) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // the chat card has no title of its own, so "Know Your Karma" is not repeated inside it
    expect(within(chat).queryByRole("heading")).toBeNull();
  });

  it("the lotus animation is switched off for reduced-motion users", () => {
    const css = readFileSync(join(__dirname, "..", "index.css"), "utf8");
    expect(css).toMatch(/\.lotus-live\s*\{[^}]*animation:[^}]*lotus-float/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.lotus-live\s*\{\s*animation:\s*none;/);
  });
});

describe("Know Your Karma guide", () => {
  it("greets the user and shows today's verified calendar, only the values that exist", async () => {
    mount();
    const box = await screen.findByTestId("karma-calendar");
    await waitFor(() => expect(within(box).getByText("Navami")).toBeInTheDocument());
    expect(screen.getAllByTestId("karma-calendar")).toHaveLength(1);
    expect(within(box).getByText("Ashlesha")).toBeInTheDocument();
    expect(within(box).getByText("Krishna")).toBeInTheDocument();
    expect(box).not.toHaveTextContent("Calculated for"); // the line is not printed
    expect(box).toHaveAttribute("title", "Calculated for New Delhi, India"); // but the reference place is still available on hover
    expect(screen.getByText("Namaste, Asha.")).toBeInTheDocument();
  });

  it("says so honestly when the calendar is not available, and shows no calendar values", async () => {
    vi.mocked(fetchTodayCalendar).mockResolvedValue(null);
    mount();
    expect(await screen.findByText(/calendar details are not available right now/i)).toBeInTheDocument();
    expect(screen.queryByText("Navami")).toBeNull();
  });

  it("offers the simple starter questions in a consistent grid, plus one built from today's tithi", async () => {
    mount();
    await screen.findByText("Navami");
    const grid = screen.getByTestId("karma-suggestions");
    const labels = within(grid).getAllByRole("button").map((b) => b.textContent);
    expect(labels).toEqual([
      "What does Navami tithi mean for me today?",
      "What should I focus on today?",
      "What habit should I improve?",
      "How can I bring more peace into my life?",
      "What can I learn from my current situation?",
      "Which good action can I practise today?",
    ]);
    expect(grid.className).toMatch(/grid-cols-1/);
    expect(grid.className).toMatch(/sm:grid-cols-2/);
  });

  it("a suggestion is sent once, even if clicked twice, and the answer uses the short format without repeating the calendar", async () => {
    mount();
    await screen.findByText("Navami");
    const q = screen.getByRole("button", { name: "What should I focus on today?" });
    fireEvent.click(q);
    fireEvent.click(q);
    const answer = await screen.findByTestId("karma-answer");
    expect(authedFetch).toHaveBeenCalledTimes(1);
    for (const h of ["Your Karma Thought", "One Good Action", "Remember"]) {
      expect(within(answer).getByText(h)).toBeInTheDocument();
    }
    // "What it means" is the calendar's explanation: it is shown once, above the chat, not in every answer
    expect(within(answer).queryByText("What it means")).toBeNull();
    expect(screen.getAllByText("What it means")).toHaveLength(1);
    // the calendar is shown once, at the top of the chat, and is not repeated in each answer
    expect(within(answer).queryByText("Today's Calendar")).toBeNull();
    expect(screen.getAllByText("Navami")).toHaveLength(1);
    expect(screen.getAllByText("Today's Calendar")).toHaveLength(1);
    expect(answer).toHaveTextContent("Say thank you to one person today.");
    // the question appears as the user's message, and is no longer offered
    expect(screen.getAllByText("What should I focus on today?")).toHaveLength(1);
  });

  it("sends the question and language to the server (never building prompts in the browser)", async () => {
    mount();
    await screen.findByText("Navami");
    fireEvent.click(screen.getByRole("button", { name: "What habit should I improve?" }));
    await screen.findByTestId("karma-answer");
    const [url, init] = vi.mocked(authedFetch).mock.calls[0];
    expect(String(url)).toMatch(/\/inner-voice\/karma\/reply$/);
    const body = JSON.parse(String(init?.body));
    expect(body.question).toBe("What habit should I improve?");
    expect(body.messages).toBeUndefined();
  });

  it("without a calendar the answer has no calendar section and no 'What it means'", async () => {
    vi.mocked(fetchTodayCalendar).mockResolvedValue(null);
    mount();
    await screen.findByText(/calendar details are not available right now/i);
    fireEvent.click(screen.getByRole("button", { name: "What should I focus on today?" }));
    const answer = await screen.findByTestId("karma-answer");
    expect(within(answer).queryByText("What it means")).toBeNull();
    expect(answer).toHaveTextContent("general reflection");
  });

  it("when the server refuses a bad reply, shows a friendly error and Try again works", async () => {
    vi.mocked(authedFetch).mockResolvedValueOnce(new Response(JSON.stringify({ success: false, code: "CHECK_FAILED" }), { status: 502 }));
    mount();
    await screen.findByText("Navami");
    fireEvent.click(screen.getByRole("button", { name: "What should I focus on today?" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("didn't come out right");
    expect(screen.queryByTestId("karma-answer")).toBeNull();
    fireEvent.click(within(alert).getByRole("button", { name: /Try again/ }));
    expect(await screen.findByTestId("karma-answer")).toBeInTheDocument();
    expect(authedFetch).toHaveBeenCalledTimes(2);
  });

  it("explains today's calendar in simple words, once, built from the verified values", async () => {
    mount();
    const box = await screen.findByTestId("karma-calendar-meaning");
    expect(box).toHaveTextContent("Today is Monday. Navami is the 9th day of the dark half (Krishna Paksha), when the Moon grows smaller each night. The Moon is in Ashlesha nakshatra (a group of stars).");
  });

  it("has no separate language selector or storage key: the labels and calendar follow the central language", async () => {
    mount();
    await screen.findByText("Navami");
    const chat = screen.getByRole("region", { name: "Know Your Karma guide" });
    expect(within(chat).queryByRole("radiogroup")).toBeNull();
    expect(within(chat).queryByRole("radio")).toBeNull();
    expect(screen.queryByText("हिंदी")).toBeNull();
    expect(screen.queryByText("Hinglish")).toBeNull();

    await act(async () => { await setLanguage("hi"); });
    expect(localStorage.getItem("karma_lang")).toBeNull();
    expect(screen.getByText(i18n.t("karma.calendarTitle", { lng: "hi" }))).toBeInTheDocument();
    expect(screen.getByText(i18n.t("karma.intro", { lng: "hi" }))).toBeInTheDocument();
    expect(screen.getByTestId("karma-calendar-meaning")).toHaveTextContent(i18n.t("glossary.weekday.Monday", { lng: "hi", defaultValue: "Monday" }));
    expect(screen.getByText(i18n.t("glossary.tithi.Navami", { lng: "hi", defaultValue: "Navami" }))).toBeInTheDocument();
    expect(localStorage.getItem("karma_lang")).toBeNull();
  });

  it("the central language is sent to the server", async () => {
    await act(async () => { await setLanguage("hi"); });
    vi.mocked(authedFetch).mockImplementation(() => ok({ thought: "छोटी आदतें हमारे मन को शांत करती हैं।", action: "आज किसी एक व्यक्ति को धन्यवाद कहें।", remember: "आप फिर से शुरू कर सकते हैं।" }));
    mount();
    await screen.findByTestId("karma-calendar-meaning");
    fireEvent.click(screen.getByRole("button", { name: i18n.t("karma.questions.0", { lng: "hi" }) }));
    const answer = await screen.findByTestId("karma-answer");
    const sent = JSON.parse(String((vi.mocked(authedFetch).mock.calls[0][1] as RequestInit).body));
    expect(sent.language).toBe("hi");
    expect(within(answer).getByText(i18n.t("karma.thought", { lng: "hi" }))).toBeInTheDocument();
  });

  it("wrong-language refusal from server shows translated error (never English output)", async () => {
    await act(async () => { await setLanguage("hi"); });
    vi.mocked(authedFetch).mockResolvedValueOnce(new Response(JSON.stringify({ success: false, code: "WRONG_LANGUAGE" }), { status: 502 }));
    mount();
    await screen.findByTestId("karma-calendar-meaning");
    fireEvent.click(screen.getByRole("button", { name: i18n.t("karma.questions.0", { lng: "hi" }) }));
    expect(await screen.findByRole("alert")).toHaveTextContent(i18n.t("karma.errors.wrongLanguage", { lng: "hi" }));
    expect(screen.queryByTestId("karma-answer")).toBeNull();
    expect(authedFetch).toHaveBeenCalledTimes(1);
  });

  it("shows a typing indicator while waiting, and a typed question can be sent with Enter", async () => {
    let release!: (r: Response) => void;
    vi.mocked(authedFetch).mockImplementation(() => new Promise<Response>((r) => { release = r; }));
    mount();
    await screen.findByText("Navami");
    const box = screen.getByLabelText("Ask about your karma");
    fireEvent.change(box, { target: { value: "Why do I get angry so fast?" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(await screen.findByTestId("karma-typing")).toBeInTheDocument();
    expect(screen.getByText("Why do I get angry so fast?")).toBeInTheDocument();
    release(new Response(JSON.stringify({ success: true, data: reply }), { status: 200 }));
    await screen.findByTestId("karma-answer");
    expect(screen.queryByTestId("karma-typing")).toBeNull();
  });

  it("signed out: the calendar waits for sign-in and nothing is sent", async () => {
    useAuthStore.setState({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
    mount();
    expect(await screen.findByText(/to see today's calendar/i)).toBeInTheDocument();
    expect(fetchTodayCalendar).not.toHaveBeenCalled();
    expect(authedFetch).not.toHaveBeenCalled();
  });
});
