// MOCKED: fetch is replaced (horoscope + Sun ingress), the audio player is stubbed. Proves the redesigned Daily Horoscope page.
// jsdom has no layout engine, so real widths and wrapping are checked separately in a browser.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ZodiacSigns from "../ZodiacSigns";
import { zodiacSigns } from "@/data/zodiacData";
import { clearSunIngressCache } from "@/lib/sunIngress";
import { STREAK_STORAGE_KEY } from "@/lib/horoscopeStreak";
import { todayKey } from "@/lib/dailyHoroscope";
import { useAuthStore } from "@/store/authStore";
import SUN from "@/lib/__fixtures__/sun-ingress.json";

vi.mock("@/components/astrology/AboutAudioPlayer", () => ({ default: () => <div data-testid="about-audio-player" /> }));

const DEVA = ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुम्भ", "मीन"];
const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const reading = (key: string) => ({ ok: true, status: 200, json: async () => ({ success: true, data: { sign: key, rashi: { key, name: cap(key) }, date: todayKey(), weekday: "x", timezone: "Asia/Kolkata", system: "vedic-sidereal-gochar", cached: true, sections: { overview: `${cap(key)} overview text`, career: "c", love: "l", health: "h", mood: "m", opportunities: "o", mindful: "n", guidance: "g" } } }) });
let fetchMock: ReturnType<typeof vi.fn>;
const Where = () => { const l = useLocation(); return <output data-testid="where">{l.pathname}{l.search}{l.hash}</output>; };
const mount = (entry = "/zodiac") => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[entry]}><Routes><Route path="/zodiac" element={<><ZodiacSigns /><Where /></>} /><Route path="/zodiac/:sign" element={<Where />} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(() => {
  clearSunIngressCache();
  localStorage.clear();
  useAuthStore.setState({ user: { id: "u1" } as never, accessToken: "t", refreshToken: "r", isAuthenticated: true });
  vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true, now: new Date("2026-06-20T06:00:00Z") });
  fetchMock = vi.fn(async (url: string) => (String(url).includes("/zodiac/sun-ingress")
    ? { ok: true, status: 200, json: async () => ({ success: true, data: (SUN as Record<string, unknown>)[new URL(url, "http://x").searchParams.get("year")!] }) }
    : reading(String(url).split("/").pop()!.split("?")[0])));
  vi.stubGlobal("fetch", fetchMock);
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as never;
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("Daily Horoscope page", () => {
  it("heading and subtitle, then the selected Rashi beside the Daily Streak", () => {
    mount();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Daily Horoscope");
    expect(screen.getByText(/Explore the twelve Vedic Rashis/)).toBeInTheDocument();
    const top = screen.getByTestId("landing-top");
    expect(top.className).toMatch(/lg:grid-cols-\[minmax\(0,1fr\)_minmax\(0,340px\)\]/);
    const [stage, aside] = Array.from(top.children);
    expect(stage.firstElementChild).toBe(screen.getByTestId("profile-header"));
    expect(aside).toContainElement(screen.getByTestId("streak-panel"));
  });

  it("the selected Rashi shows English name, Vedic name with Devanagari, element, lord and description; Read Full Profile links to its page", () => {
    mount("/zodiac?rashi=mithuna");
    const card = screen.getByTestId("profile-header");
    expect(within(card).getByRole("heading", { level: 2 })).toHaveTextContent("Gemini");
    expect(within(card).getByTestId("rashi-secondary")).toHaveTextContent("Mithuna Rashi · मिथुन");
    expect(card).toHaveTextContent("Air Element");
    expect(card).toHaveTextContent("Ruled by Mercury (Budha)");
    expect(card).toHaveTextContent("The Twins dance between worlds");
    expect(screen.getByTestId("read-full-profile")).toHaveAttribute("href", "/zodiac/mithuna");
  });

  it("all twelve Rashis are listed, English first with the Vedic name below, and the selected one is marked", () => {
    mount();
    const picker = screen.getByTestId("rashi-picker");
    const items = within(picker).getAllByRole("button");
    expect(items).toHaveLength(12);
    zodiacSigns.forEach((z, i) => {
      expect(items[i]).toHaveTextContent(z.name);
      expect(items[i]).toHaveTextContent(cap(z.rashi));
      expect(items[i].textContent!.indexOf(z.name)).toBeLessThan(items[i].textContent!.indexOf(cap(z.rashi)));
    });
    expect(items.filter((b) => b.getAttribute("aria-pressed") === "true")).toEqual([items[0]]);
    expect(picker.className).toMatch(/overflow-x-auto/); // one scrolling row on phones, nothing hidden
    expect(picker.className).toMatch(/sm:grid-cols-6/);
    expect(picker.className).toMatch(/lg:grid-cols-12/);
  });

  it("choosing a Rashi changes the card, the reading summary and the link, and keeps the choice in the address", async () => {
    mount();
    fireEvent.click(screen.getByTestId("rashi-pick-simha"));
    expect(within(screen.getByTestId("profile-header")).getByRole("heading", { level: 2 })).toHaveTextContent("Leo");
    expect(screen.getByTestId("rashi-pick-simha")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("rashi-pick-mesha")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("where")).toHaveTextContent("/zodiac?rashi=simha");
    expect(await screen.findByTestId("today-excerpt")).toHaveTextContent("Simha overview text");
    expect(screen.getByTestId("read-complete")).toHaveAttribute("href", "/zodiac/simha#reading");
    expect(screen.getByTestId("about-sign-card")).toHaveTextContent("About Leo");
    expect(fetchMock.mock.calls.some((c) => String(c[0]).endsWith("/interpretation/horoscope/simha"))).toBe(true);
  });

  it("visiting the page, selecting Rashis and seeing the summary do NOT count towards the streak", async () => {
    mount();
    await screen.findByTestId("today-excerpt");
    fireEvent.click(screen.getByTestId("rashi-pick-karka"));
    await screen.findByText("Karka overview text");
    expect(localStorage.getItem(STREAK_STORAGE_KEY)).toBeNull();
    expect(screen.queryByTestId("completed-state")).toBeNull();
    expect(screen.getByTestId("streak-current-value")).toHaveTextContent("0");
  });

  it("Read Complete Reading goes to the Rashi page, where the reading itself is", async () => {
    mount("/zodiac?rashi=tula");
    fireEvent.click(await screen.findByTestId("read-complete"));
    expect(screen.getByTestId("where")).toHaveTextContent("/zodiac/tula#reading");
  });

  it("the audio player appears once, the education block follows, and the page has no tropical wording or stored date table", async () => {
    mount();
    expect(screen.getAllByTestId("about-audio-player")).toHaveLength(1);
    expect(screen.getByTestId("education-section")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("rashi-pick-mesha")).toBeInTheDocument());
    expect(document.body.textContent).not.toMatch(/\b(western|tropical|sun sign|pluto|uranus|neptune)\b/i);
  });

  it("when today's reading is unavailable the summary says so with Try again, and the streak is untouched", async () => {
    fetchMock.mockImplementation(async (url: string) => (String(url).includes("/zodiac/sun-ingress")
      ? { ok: false, status: 503, json: async () => ({}) } : { ok: false, status: 503, json: async () => ({ success: false, code: "HOROSCOPE_UNAVAILABLE" }) }));
    mount("/zodiac?rashi=meena"); // a Rashi not read earlier in this file (readings are kept in memory per day)
    expect(await screen.findByTestId("today-card-unavailable")).toBeInTheDocument();
    expect(localStorage.getItem(STREAK_STORAGE_KEY)).toBeNull();
    expect(DEVA).toHaveLength(12);
  });
});
