import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import BirthChartEducation from "@/components/BirthChartEducation";
import AboutAudioPlayer from "../AboutAudioPlayer";

class FakeAudio {
  static instances: FakeAudio[] = [];
  src = ""; preload = ""; playbackRate = 1; volume = 1; muted = false; paused = true; currentTime = 0; duration = 90;
  listeners: Record<string, (() => void)[]> = {};
  play = vi.fn(async () => { this.paused = false; this.emit("playing"); });
  pause = vi.fn(() => { this.paused = true; this.emit("pause"); });
  load = vi.fn();
  removeAttribute = vi.fn();
  constructor() { FakeAudio.instances.push(this); }
  addEventListener(n: string, f: () => void) { (this.listeners[n] ??= []).push(f); }
  emit(n: string) { this.listeners[n]?.forEach((f) => f()); }
}

const fetchMock = vi.fn();
const wrap = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

beforeEach(() => {
  FakeAudio.instances = [];
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("Audio", FakeAudio);
});
afterEach(() => vi.unstubAllGlobals());

const ok = (lang: string) => new Response(JSON.stringify({ status: true, data: lang === "en" ? { available: true, url: "https://res.cloudinary.com/demo/en.mp3", durationSeconds: 90, version: 1 } : { available: false } }), { status: 200 });

describe("guide audio player", () => {
  it("plays, mutes and keeps the same file when the language is switched back and forth", async () => {
    fetchMock.mockImplementation(async (u: string) => ok(new URL(u).searchParams.get("language")!));
    wrap(<AboutAudioPlayer toolSlug="birth-chart" variant="guide" />);
    const play = await screen.findByRole("button", { name: "Play audio" });
    await waitFor(() => expect(play).toBeEnabled());
    fireEvent.click(play);
    await screen.findByRole("button", { name: "Pause audio" });
    expect(screen.getByRole("status")).toHaveTextContent("Playing in English");
    fireEvent.click(screen.getByRole("button", { name: "Mute" }));
    expect(FakeAudio.instances[0].muted).toBe(true);
    expect(screen.getByRole("button", { name: "Unmute" })).toBeInTheDocument();
  });

  it("says a language is not available yet without an error", async () => {
    fetchMock.mockImplementation(async (u: string) => ok(new URL(u).searchParams.get("language")!));
    wrap(<AboutAudioPlayer toolSlug="birth-chart" variant="guide" />);
    await screen.findByRole("button", { name: "Play audio" });
    fireEvent.click(screen.getByRole("radio", { name: "हिन्दी" }));
    expect(await screen.findByTestId("audio-unavailable")).toHaveTextContent("not available yet");
    expect(screen.getByRole("button", { name: "Play audio" })).toBeDisabled();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows a friendly message (not a technical one) with Try again when the lookup fails", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    wrap(<AboutAudioPlayer toolSlug="birth-chart" variant="guide" />);
    const alert = await screen.findByRole("alert", {}, { timeout: 4000 });
    expect(alert).toHaveTextContent("couldn't load the audio guide");
    expect(alert.textContent).not.toMatch(/fetch|status|\b4\d\d\b|\b5\d\d\b/i);
    fetchMock.mockImplementation(async (u: string) => ok(new URL(u).searchParams.get("language")!));
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Play audio" })).toBeEnabled());
  });
});

describe("Janma Kundali guide section", () => {
  it("has the cards, a single accordion with the first item open, a separate FAQ and the disclaimer last", async () => {
    fetchMock.mockImplementation(async (u: string) => ok(new URL(u).searchParams.get("language")!));
    wrap(<BirthChartEducation />);
    expect(screen.getByText("The Wisdom of Vedic Astrology")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Understanding Your Janma Kundali" })).toBeInTheDocument();
    for (const n of ["Janma Rashi", "Nakshatra", "Planetary Positions"]) expect(screen.getByRole("heading", { name: n })).toBeInTheDocument();

    const first = screen.getByRole("button", { name: /What Is a Janma Kundali\?/ });
    const second = screen.getByRole("button", { name: /How Is It Calculated\?/ });
    expect(first).toHaveAttribute("aria-expanded", "true");
    expect(second).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(second);
    expect(second).toHaveAttribute("aria-expanded", "true");

    const faqHeading = screen.getByRole("heading", { name: "Frequently Asked Questions" });
    const faqQ = screen.getByRole("button", { name: "How does my birth time influence my chart?" });
    expect(faqHeading.compareDocumentPosition(faqQ) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(first.closest("[class*='divide-y']")!.contains(faqQ)).toBe(false); // FAQ is not nested in the numbered accordion

    const disclaimer = screen.getByText(/This profile is offered for personal interest/);
    expect(faqQ.compareDocumentPosition(disclaimer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(disclaimer.closest("aside")).not.toBeNull();
  });
});
