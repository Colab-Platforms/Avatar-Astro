// MOCKED: fetch is replaced and Ask Divya is stubbed. Proves the /zodiac/gemini page structure and behaviour in jsdom.
// The page shows the English name first ("Gemini") with the Vedic name beside it ("Mithuna Rashi · मिथुन"); the Sun ingress dates
// come from /api/zodiac/sun-ingress (fixture = the engine's real output), routed separately from the horoscope requests.
// jsdom has no layout engine, so real widths and the visual two-column result still need a check in a browser.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ZodiacDetail from "../ZodiacDetail";
import { todayKey } from "@/lib/dailyHoroscope";
import { zodiacImages } from "@/data/zodiacImages";
import { clearSunIngressCache } from "@/lib/sunIngress";
import { STREAK_STORAGE_KEY } from "@/lib/horoscopeStreak";
import { useAuthStore } from "@/store/authStore";
import SUN from "@/lib/__fixtures__/sun-ingress.json";

vi.mock("@/features/guru/AskDivyaSection", () => ({ default: ({ feature }: { feature: string }) => <div data-testid="ask-divya">{feature}</div> }));

const sections = { overview: "Gemini overview", career: "Gemini career", love: "Gemini love", health: "Gemini health", mood: "Gemini mood", opportunities: "Gemini opps", mindful: "Gemini mindful", guidance: "Gemini guidance" };
const ok = (extra: object = {}) => ({ ok: true, status: 200, json: async () => ({ success: true, data: { sign: "gemini", date: todayKey(), weekday: "x", timezone: "Asia/Kolkata", system: "western-tropical-sun-sign", cached: true, sections: { ...sections, ...extra } } }) });
const follows = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
const Where = () => <output data-testid="where">{useLocation().pathname}</output>;
const mount = (entry = "/zodiac/gemini") => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[entry]}>
      <Routes><Route path="/zodiac/:sign" element={<><ZodiacDetail /><Where /></>} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
let fetchMock: ReturnType<typeof vi.fn>;
/** The horoscope requests only (the Sun ingress request is answered separately, so one-off horoscope responses stay in order). */
let horoMock: ReturnType<typeof vi.fn>;
const sunOk = (url: string) => ({ ok: true, status: 200, json: async () => ({ success: true, data: (SUN as Record<string, unknown>)[new URL(url, "http://x").searchParams.get("year")!] }) });
let day = 0;

beforeEach(() => {
  // The page keeps each sign's reading for the calendar day, so every test runs on its own day to start uncached.
  vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true });
  vi.setSystemTime(new Date(Date.UTC(2026, 0, 1 + day++, 6, 0, 0)));
  clearSunIngressCache();
  horoMock = vi.fn(async () => ok());
  fetchMock = vi.fn(async (url: string, init?: unknown) => (String(url).includes("/zodiac/sun-ingress") ? sunOk(String(url)) : horoMock(url, init)));
  vi.stubGlobal("fetch", fetchMock);
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as never;
  localStorage.clear();
  useAuthStore.setState({ user: { id: "u1" } as never, accessToken: "t", refreshToken: "r", isAuthenticated: true });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("/zodiac/gemini (Mithuna): top section", () => {
  it("opens with the Gemini profile on the left and Today's Horoscope, Gemini and today's date on the right", async () => {
    mount();
    const top = screen.getByTestId("top-section");
    const [left, right] = Array.from(top.children);
    expect(left).toBe(screen.getByTestId("profile-header"));
    expect(right).toBe(screen.getByTestId("top-aside")); // the profile and the Daily Streak sit together
    expect(within(right as HTMLElement).getByTestId("streak-panel")).toBeInTheDocument();
    expect(top.className).toMatch(/items-start/); // neither card is stretched to match the other
    expect(top.className).toMatch(/lg:grid-cols-\[minmax\(0,1.5fr\)_minmax\(0,1fr\)\]/); // two columns from the lg breakpoint
    const panel = screen.getByTestId("horoscope-title-panel");
    expect(within(panel).getByTestId("title-today")).toHaveTextContent("Today's Horoscope");
    expect(within(panel).getByTestId("title-sign")).toHaveTextContent("Gemini");
    expect(within(panel).getByTestId("title-sign-vedic")).toHaveTextContent("Mithuna Rashi · मिथुन");
    expect(within(panel).getByTestId("reading-date")).toHaveTextContent(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), \d{1,2} [A-Z][a-z]+ \d{4}$/);
    await screen.findByTestId("daily-reading");
    expect(within(panel).getByTestId("reading-date")).toHaveTextContent(new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${todayKey()}T00:00:00Z`)));
    expect(screen.getAllByTestId("reading-date")).toHaveLength(1); // the date appears once, at the top
    // the title and date sit above everything else on the page, never between the cards and the reading
    expect(follows(panel, screen.getByTestId("explore-more"))).toBe(true);
    expect(follows(panel, screen.getByTestId("shuffle-cards"))).toBe(true);
    expect(screen.getByTestId("explore-more").contains(panel)).toBe(false);
  });

  it("shows the full Gemini profile: image, label, heading, Vedic name, Sun ingress, element, ruler, description, traits, strengths, areas to watch and compatible signs", async () => {
    mount();
    const profile = screen.getByTestId("zodiac-profile");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Gemini ♊");
    expect(screen.getByTestId("zodiac-image")).toHaveAttribute("src", zodiacImages.Gemini);
    const header = screen.getByTestId("profile-header");
    expect(within(header).getByTestId("rashi-secondary")).toHaveTextContent("Mithuna Rashi · मिथुन");
    for (const text of ["Vedic Rashi (sidereal) profile", "Air Element", "Ruled by Mercury (Budha)", "The Twins dance between worlds"]) expect(header).toHaveTextContent(text);
    // 2026 Sun ingress into Mithuna from the engine (Swiss Ephemeris agrees within a minute), in IST
    expect(await within(header).findByTestId("sun-transit-enters")).toHaveTextContent("Enters: 15 Jun 2026, 12:54 PM IST");
    expect(within(header).getByTestId("sun-transit-leaves")).toHaveTextContent("Until it enters Cancer: 16 Jul 2026, 11:40 PM IST");
    const list = (h: string) => within(screen.getByRole("heading", { level: 2, name: h }).closest("section")!).getAllByRole("listitem").map((li) => li.textContent);
    expect(list("Core Traits")).toEqual(["Adaptable", "Outgoing", "Intelligent", "Curious"]);
    expect(list("Strengths")).toEqual(["Communication", "Versatility", "Wit"]);
    expect(list("Areas to Watch")).toEqual(["Indecisiveness", "Nervousness", "Inconsistency"]);
    expect(list("Friendly Rashis")).toEqual(["Taurus", "Virgo", "Libra"]);
    expect(screen.getByTestId("profile-details")).toHaveTextContent("ruled by the same graha or by its natural friends");
    expect(screen.getAllByTestId("zodiac-profile")).toHaveLength(1);
    expect(screen.getByTestId("profile-header").closest("main")).toHaveAttribute("data-layout", "new");
  });
});

describe("/zodiac/gemini: page order", () => {
  it("profile + title/date → Explore More → Shuffle Cards (button, instruction, five cards) → reading sections → Daily Streak → navigation, other signs, Ask Divya", async () => {
    mount();
    const reading = await screen.findByTestId("daily-reading");
    fireEvent.click(screen.getByTestId("daily-card-1"));
    const reveal = await screen.findByTestId("card-reveal");
    const order: [string, Element][] = [
      ["profile", screen.getByTestId("profile-header")],
      ["streak", screen.getByTestId("streak-panel")],
      ["title", screen.getByTestId("horoscope-title-panel")],
      ["rashi picker", screen.getByTestId("rashi-nav")],
      ["explore", screen.getByRole("heading", { level: 2, name: "Explore More" })],
      ["shuffle heading", screen.getByRole("heading", { level: 3, name: "Shuffle Cards" })],
      ["shuffle button", screen.getByTestId("shuffle-cards")],
      ["instruction", screen.getByTestId("deck-instruction")],
      ["cards", screen.getByTestId("daily-cards")],
      ["interpretation", reveal],
      ...["section-overview", "section-career", "section-love", "section-health", "section-mood", "section-opportunities", "section-mindful", "section-guidance", "lucky-details", "daily-basis"].map((id) => [id, within(reading).getByTestId(id)] as [string, Element]),
      ["details", screen.getByTestId("profile-details")],
      ["links", screen.getByTestId("beyond-sun-sign")],
      ["other signs", screen.getByRole("navigation", { name: /other signs/i })],
      ["ask divya", screen.getByTestId("ask-divya")],
    ];
    order.forEach(([name, el], i) => { if (i) expect(follows(order[i - 1][1], el), `${order[i - 1][0]} → ${name}`).toBe(true); });
    expect(screen.getAllByTestId(/^daily-card-/)).toHaveLength(5);
    expect(screen.getAllByRole("heading", { name: "Explore More" })).toHaveLength(1); // the links block has its own heading
    const titles = ["Today's Overview", "Career & Finance", "Love & Relationships", "Health & Well-being", "Energy & Mood", "Opportunities Today", "Be Mindful Of", "Today's Guidance", "Lucky Details"];
    for (const t of titles) expect(within(reading).getAllByRole("heading", { level: 4, name: t })).toHaveLength(1);
    expect(within(reading).getByText("Advanced astrology details")).toBeInTheDocument();
    for (const id of ["streak-panel"]) expect(screen.getByTestId(id)).toHaveTextContent(/Current Streak.*Best Streak.*Total/);
    expect(screen.getByTestId("next-milestone")).toHaveTextContent("Days Remaining");
    expect(screen.queryByTestId("complete-horoscope")).toBeNull(); // no button: the day completes when the reading is seen
    expect(screen.getByTestId("week-tracker").children).toHaveLength(7);
  });
});

describe("/zodiac/gemini: Tarot and horoscope are independent", () => {
  it("the horoscope shows without any card being tapped", async () => {
    mount();
    expect(await screen.findByText("Gemini overview")).toBeVisible();
    expect(screen.queryByTestId("card-reveal")).toBeNull();
  });

  it("revealing a card shows its name, themes, meaning and what to watch for; closing it hides only the card", async () => {
    mount();
    await screen.findByText("Gemini overview");
    const before = fetchMock.mock.calls.length;
    const card = screen.getByTestId("daily-card-2");
    fireEvent.click(card);
    expect(card).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByTestId("selected-card-name")).toHaveTextContent(card.getAttribute("data-card")!);
    expect(within(screen.getByTestId("card-themes")).getAllByRole("listitem").length).toBeGreaterThan(0);
    expect(screen.getByTestId("card-text").textContent).not.toContain("Gemini overview");
    expect(screen.getByTestId("card-shadow")).toHaveTextContent("Worth watching for:");
    expect(screen.getByText("Gemini overview")).toBeVisible();
    fireEvent.click(card);
    expect(card).toHaveAttribute("aria-pressed", "false");
    await waitFor(() => expect(screen.queryByTestId("card-reveal")).toBeNull());
    expect(screen.getByText("Gemini overview")).toBeVisible();
    expect(screen.getByTestId("zodiac-profile")).toBeVisible();
    expect(screen.getByTestId("horoscope-title-panel")).toBeVisible();
    expect(fetchMock.mock.calls.length).toBe(before); // never reloaded
  });

  it("shuffling turns every card face-down and draws a new set, without hiding, resetting or reloading the horoscope", async () => {
    mount();
    await screen.findByText("Gemini overview");
    const before = fetchMock.mock.calls.length;
    fireEvent.click(screen.getByTestId("daily-card-0"));
    const names = () => screen.getAllByTestId(/^daily-card-/).map((c) => c.getAttribute("data-card"));
    const first = names();
    let changed = false;
    for (let i = 0; i < 6 && !changed; i++) {
      fireEvent.click(screen.getByTestId("shuffle-cards"));
      expect(screen.getByTestId("shuffle-cards")).toBeDisabled();
      expect(screen.getByText("Gemini overview")).toBeVisible(); // still there mid-shuffle
      await waitFor(() => expect(screen.getByTestId("shuffle-cards")).not.toBeDisabled(), { timeout: 4000 });
      changed = JSON.stringify(names()) !== JSON.stringify(first);
    }
    expect(changed).toBe(true);
    expect(screen.getAllByTestId(/^daily-card-/).every((c) => c.getAttribute("aria-pressed") === "false")).toBe(true);
    expect(screen.queryByTestId("card-reveal")).toBeNull();
    expect(screen.getByText("Gemini overview")).toBeVisible();
    expect(fetchMock.mock.calls.length).toBe(before);
  });

  it("a failed horoscope shows Try again and never locks the Tarot deck; Try again recovers", async () => {
    horoMock.mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({ success: false, code: "HOROSCOPE_UNAVAILABLE" }) });
    mount();
    expect(await screen.findByTestId("reading-unavailable")).toHaveTextContent("isn't available right now");
    expect(screen.getByTestId("daily-card-0")).not.toBeDisabled();
    fireEvent.click(screen.getByTestId("daily-card-0"));
    expect(await screen.findByTestId("card-reveal")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Try again/ }));
    expect(await screen.findByText("Gemini overview")).toBeVisible();
    expect(screen.getByTestId("card-reveal")).toBeInTheDocument(); // retrying the horoscope leaves the card as it was
  });

  it("network failure shows an error with Try again; while loading, a loading state shows and the deck is usable", async () => {
    horoMock.mockReturnValueOnce(new Promise(() => {}));
    const first = mount();
    expect(screen.getByTestId("reading-loading")).toBeInTheDocument();
    expect(screen.getByTestId("daily-card-0")).not.toBeDisabled();
    first.unmount();
    vi.setSystemTime(new Date(Date.now() + 86_400_000)); // a fresh day, so nothing is cached
    horoMock.mockRejectedValueOnce(new TypeError("offline"));
    mount();
    expect(await screen.findByTestId("reading-error")).toHaveTextContent("couldn't reach the server");
    expect(screen.getByRole("button", { name: /Try again/ })).toBeInTheDocument();
  });
});

describe("/zodiac/gemini: content", () => {
  it("Lucky Details shows what the source gave", async () => {
    horoMock.mockResolvedValue(ok({ lucky: { color: "Yellow", number: "5" } }));
    mount();
    expect(await screen.findByTestId("lucky-colour")).toHaveTextContent("Yellow");
    expect(screen.getByTestId("lucky-number")).toHaveTextContent("5");
  });

  it("Lucky Details says so plainly when the source gave nothing, and invents nothing", async () => {
    mount();
    expect(await screen.findByTestId("lucky-none")).toHaveTextContent("No lucky colour or number was given for today.");
    expect(screen.getByTestId("daily-reading").textContent).not.toMatch(/undefined|null/);
  });

  it("keeps the honest note: a general Rashi reading, from calculated Vedic positions, not a personal chart", async () => {
    mount();
    await screen.findByTestId("daily-reading");
    expect(screen.getByTestId("system-note")).toHaveTextContent("general reading for everyone whose Janma Rashi (Moon sign) is Gemini (Mithuna Rashi)");
    expect(screen.getByTestId("system-note")).toHaveTextContent("not your personal chart");
    expect(screen.getByTestId("daily-basis")).toHaveTextContent("Vedic (sidereal) zodiac");
    expect(screen.getByTestId("daily-basis")).toHaveTextContent("A general Rashi reading");
  });

  it("Weekly tab: the top panel says Weekly Horoscope and drops the date; the Tarot deck stays", async () => {
    mount();
    await screen.findByTestId("daily-reading");
    fireEvent.click(screen.getByRole("tab", { name: /weekly horoscope/i }));
    expect(within(screen.getByTestId("horoscope-title-panel")).getByTestId("title-today")).toHaveTextContent("Weekly Horoscope");
    expect(screen.queryByTestId("reading-date")).toBeNull();
    expect(screen.getByTestId("daily-tab-content")).not.toBeVisible();
    expect(screen.getByTestId("shuffle-cards")).toBeVisible();
  });
});

describe("/zodiac/gemini: Daily Streak and navigation", () => {
  it("the Daily Streak completes by itself once today's reading is on screen, updates at once, and does not count twice", async () => {
    mount();
    expect(screen.queryByTestId("complete-horoscope")).toBeNull();
    expect(localStorage.getItem(STREAK_STORAGE_KEY)).toBeNull(); // opening the page is not a completion
    await screen.findByTestId("daily-reading");
    await waitFor(() => expect(screen.getByTestId("completed-state")).toBeInTheDocument());
    expect(screen.getByTestId("streak-current-value")).toHaveTextContent("1");
    expect(JSON.parse(localStorage.getItem(STREAK_STORAGE_KEY)!)).toHaveLength(1);
    fireEvent.click(screen.getByTestId("shuffle-cards")); // shuffling or revealing cards neither adds nor removes anything
    await waitFor(() => expect(screen.getByTestId("shuffle-cards")).not.toBeDisabled(), { timeout: 4000 });
    expect(JSON.parse(localStorage.getItem(STREAK_STORAGE_KEY)!)).toHaveLength(1);
  });

  it("a signed-out visitor's streak is recorded the same way", async () => {
    useAuthStore.setState({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
    mount();
    await waitFor(() => expect(screen.getByTestId("completed-state")).toBeInTheDocument());
    expect(JSON.parse(localStorage.getItem(STREAK_STORAGE_KEY)!)).toHaveLength(1);
  });

  it("a reading that is unavailable does not complete the streak", async () => {
    horoMock.mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({ success: false, code: "HOROSCOPE_UNAVAILABLE" }) });
    mount();
    await screen.findByTestId("reading-unavailable");
    expect(localStorage.getItem(STREAK_STORAGE_KEY)).toBeNull();
  });

  it("each compatible sign links to its own page; the neighbouring Rashis are Taurus (Vrishabha) and Cancer (Karka)", async () => {
    mount();
    const compat = screen.getByRole("heading", { level: 2, name: "Friendly Rashis" }).closest("section")!;
    expect(within(compat).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/zodiac/vrishabha", "/zodiac/kanya", "/zodiac/tula"]);
    const nav = screen.getByRole("navigation", { name: /other signs/i });
    expect(within(nav).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/zodiac/vrishabha", "/zodiac/karka"]);
    fireEvent.click(within(compat).getByRole("link", { name: "Libra" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/zodiac/tula");
    expect(await screen.findByRole("heading", { level: 1, name: /Libra/ })).toBeInTheDocument(); // sign switching lands on the Libra (Tula) page
  });
});

describe("mobile layout contract (class-level: jsdom has no layout engine; real widths still need a browser check)", () => {
  it("five cards fit side by side at 360px and 375px, each at least 44px wide", () => {
    mount();
    const style = Array.from(document.querySelectorAll("style")).map((s) => s.textContent).join("");
    const m = style.match(/\.trr-daily-v2\{--w:clamp\((\d+)px,([\d.]+)vw,(\d+)px\)\}/)!;
    expect(m).not.toBeNull();
    const [min, vw, max] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const row = screen.getByTestId("daily-cards");
    expect(row.className).toMatch(/\btrr-daily-v2\b/);
    const gap = row.className.match(/gap-\[clamp\((\d+)px,([\d.]+)vw,(\d+)px\)\]/)!;
    expect(row.className).not.toMatch(/(^|\s)px-2(\s|$)/); // no extra side padding on phones
    expect(screen.getByTestId("tarot-section").className).toMatch(/\bpx-3\b/);
    for (const width of [360, 375]) {
      const card = Math.min(max, Math.max(min, (vw / 100) * width));
      const g = Math.min(Number(gap[3]), Math.max(Number(gap[1]), (Number(gap[2]) / 100) * width));
      const available = width - 2 * 16 /* main px-4 */ - 2 * 12 /* px-3 */ - 2 /* border */;
      expect(5 * card + 4 * g, `${width}px`).toBeLessThanOrEqual(available);
      expect(card, `${width}px tap target`).toBeGreaterThanOrEqual(44);
    }
  });

  it("on phones the top section is one column, profile first and the title/date panel right after it, both before Explore More", () => {
    mount();
    const top = screen.getByTestId("top-section");
    expect(top.className).toMatch(/(^|\s)grid(\s|$)/);
    expect(top.className).not.toMatch(/(^|\s)grid-cols-/); // single column below md
    expect(follows(screen.getByTestId("profile-header"), screen.getByTestId("horoscope-title-panel"))).toBe(true);
    expect(follows(screen.getByTestId("horoscope-title-panel"), screen.getByTestId("explore-more"))).toBe(true);
  });
});
