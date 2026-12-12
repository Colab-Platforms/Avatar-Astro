// MOCKED: fetch is replaced and Ask Divya is stubbed. Proves every one of the 12 Rashi pages uses the common layout with its own Vedic data,
// shows the English name first with the Vedic name beside it, and shows the Sun ingress dates the SERVER calculated (fixture = the
// engine's real 2026/2027 output from /api/zodiac/sun-ingress), never a fixed table.
// jsdom has no layout engine, so real widths and the visual two-column result still need a check in a browser.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ZodiacDetail from "../ZodiacDetail";
import { zodiacSigns, findRashi } from "@/data/zodiacData";
import { clearSunIngressCache } from "@/lib/sunIngress";
import SUN from "@/lib/__fixtures__/sun-ingress.json";
import { zodiacImages } from "@/data/zodiacImages";
import { todayKey } from "@/lib/dailyHoroscope";

vi.mock("@/features/guru/AskDivyaSection", () => ({ default: () => <div data-testid="ask-divya" /> }));

const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const rashiName = (name: string) => cap(findRashi(name)!.rashi);
const DEVANAGARI = ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुम्भ", "मीन"];
const GRAHA: Record<string, string> = { Sun: "Surya", Moon: "Chandra", Mars: "Mangal", Mercury: "Budha", Jupiter: "Guru", Venus: "Shukra", Saturn: "Shani" };
let sunDown = false;
const sun = (url: string) => {
  const y = new URL(url, "http://x").searchParams.get("year")!;
  const data = (SUN as Record<string, unknown>)[y];
  return sunDown || !data ? { ok: false, status: 503, json: async () => ({ success: false, code: "SUN_INGRESS_UNAVAILABLE" }) } : { ok: true, status: 200, json: async () => ({ success: true, data }) };
};
const facts = (key: string) => ({
  system: "vedic-sidereal-gochar", reference: "2026-12-10 06:00 IST", conventions: "c", ayanamsaDegrees: 24.2, rashi: { key, name: cap(key), lord: "Mars", element: "Fire" },
  panchang: { tithi: "Dashami", paksha: "Shukla (waxing)", moonNakshatra: "Rohini", moonPada: 2 }, saturn: { sadeSati: null, dhaiya: null },
  grahas: [{ graha: "Saturn", rashi: "Meena", degree: 3.2, house: 5, favourable: false, retrograde: false, combust: false }], events: [],
});
const ok = (key: string) => ({ ok: true, status: 200, json: async () => ({ success: true, data: { sign: key, rashi: { key, name: cap(key) }, facts: facts(key), date: todayKey(), weekday: "x", timezone: "Asia/Kolkata", system: "vedic-sidereal-gochar", cached: true, sections: { overview: `${cap(key)} overview`, career: "c", love: "l", health: "h", mood: "m", opportunities: "o", mindful: "n", guidance: "g" } } }) });
const follows = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
const Where = () => <output data-testid="where">{useLocation().pathname}</output>;
const mount = (slug: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[`/zodiac/${slug}`]}><Routes><Route path="/zodiac/:sign" element={<><ZodiacDetail /><Where /></>} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  // Only Date is pinned (to 20 June 2026, IST), so "this year" is 2026; timers stay real for the animations.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-06-20T06:00:00Z") });
  sunDown = false;
  clearSunIngressCache();
  fetchMock = vi.fn(async (url: string) => (String(url).includes("/zodiac/sun-ingress") ? sun(String(url)) : ok(String(url).split("/").pop()!.split("?")[0])));
  vi.stubGlobal("fetch", fetchMock);
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as never;
  localStorage.clear();
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

const RASHIS = ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrishchika", "Dhanu", "Makara", "Kumbha", "Meena"];
const LORDS = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"];

describe("the data is Vedic", () => {
  it("twelve Rashis in sidereal order with the classical lords and no outer planets", () => {
    expect(zodiacSigns.map((z) => cap(z.rashi))).toEqual(RASHIS);
    expect(zodiacSigns.map((z) => z.ruling)).toEqual(LORDS);
    expect(zodiacSigns.every((z) => !("traditionalRuling" in z))).toBe(true);
  });
  it("no Sun transit dates are stored with the signs: they come from the server for a given year", () => {
    expect(zodiacSigns.every((z) => !("dates" in z))).toBe(true);
  });
  it("element and lord of all twelve match the classical Vedic table", () => {
    expect(zodiacSigns.map((z) => `${z.element}/${z.ruling}`)).toEqual([
      "Fire/Mars", "Earth/Venus", "Air/Mercury", "Water/Moon", "Fire/Sun", "Earth/Mercury",
      "Air/Venus", "Water/Mars", "Fire/Jupiter", "Earth/Saturn", "Air/Saturn", "Water/Jupiter",
    ]);
  });
  it("friendly Rashis follow lord friendship (same lord or mutual natural friends), symmetric, never the Rashi itself", () => {
    const f = (n: string) => findRashi(n)!.compatibility.map((c) => rashiName(c));
    expect(f("Aries")).toEqual(["Simha", "Vrishchika", "Dhanu", "Meena"]);
    expect(f("Cancer")).toEqual(["Simha"]);
    for (const z of zodiacSigns) { expect(z.compatibility).not.toContain(z.name); for (const c of z.compatibility) expect(findRashi(c)!.compatibility).toContain(z.name); }
  });
});

describe("all 12 Rashi pages use the common layout with their own data", () => {
  it.each(zodiacSigns.map((z, i) => [z.rashi, i] as const))("%s", async (slug, i) => {
    const z = zodiacSigns[i];
    const name = z.name; // English is the primary display name
    const vedic = `${cap(slug)} Rashi · ${DEVANAGARI[i]}`;
    const ing = (SUN as any)["2026"].ingresses.find((x: { key: string }) => x.key === slug);
    const { unmount } = mount(slug);
    // new layout, own profile
    expect(screen.getByTestId("zodiac-profile").closest("main")).toHaveAttribute("data-layout", "new");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(`${name} ${z.symbol}`);
    expect(screen.getByTestId("zodiac-image")).toHaveAttribute("src", zodiacImages[z.name]);
    const header = screen.getByTestId("profile-header");
    expect(within(header).getByTestId("rashi-secondary")).toHaveTextContent(vedic);
    for (const text of [`${z.element} Element`, `Ruled by ${z.ruling} (${GRAHA[z.ruling]})`, z.description, "Vedic Rashi (sidereal) profile"]) expect(header).toHaveTextContent(text);
    // The Sun ingress for 2026 from the server, in IST, with the year named and the meaning explained
    const sunPanel = within(header).getByTestId("sun-transit-panel");
    expect(sunPanel).toHaveTextContent(`The Sun in ${name} (${cap(slug)} Rashi), 2026`);
    const enters = await within(sunPanel).findByTestId("sun-transit-enters");
    const d = (ist: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(ist.slice(0, 10) + "T00:00:00Z"));
    expect(enters).toHaveTextContent(`Enters: ${d(ing.entersIst)}`);
    expect(enters).toHaveTextContent(/IST$/);
    expect(within(sunPanel).getByTestId("sun-transit-leaves")).toHaveTextContent(`Until it enters ${zodiacSigns[(i + 1) % 12].name}: ${d(ing.leavesIst)}`);
    expect(sunPanel).toHaveTextContent("The Sun stays in a Rashi until it enters the next one");
    expect(sunPanel).toHaveTextContent("not your Janma Rashi");
    const list = (h: string) => within(screen.getByRole("heading", { level: 2, name: h }).closest("section")!).getAllByRole("listitem").map((li) => li.textContent);
    expect(list("Core Traits")).toEqual(z.traits);
    expect(list("Strengths")).toEqual(z.strengths);
    expect(list("Areas to Watch")).toEqual(z.weaknesses);
    expect(list("Friendly Rashis")).toEqual(z.compatibility);
    // title and date at the top right, beside the profile
    const top = screen.getByTestId("top-section");
    expect(Array.from(top.children)).toEqual([header, screen.getByTestId("top-aside")]);
    const panel = screen.getByTestId("horoscope-title-panel");
    expect(within(panel).getByTestId("title-today")).toHaveTextContent("Today's Horoscope");
    expect(within(panel).getByTestId("title-sign")).toHaveTextContent(name);
    expect(within(panel).getByTestId("title-sign-vedic")).toHaveTextContent(vedic);
    expect(within(panel).getByTestId("reading-date")).toHaveTextContent(/\d{4}$/);
    // order
    const reading = await screen.findByTestId("daily-reading");
    expect(reading).toHaveTextContent(`${cap(slug)} overview`);
    const order = [panel, screen.getByTestId("rashi-nav"), screen.getByRole("heading", { level: 2, name: "Explore More" }), screen.getByTestId("shuffle-cards"), screen.getByTestId("deck-instruction"), screen.getByTestId("daily-cards"), reading, screen.getByTestId("profile-details"), screen.getByRole("navigation", { name: /other signs/i }), screen.getByTestId("ask-divya")];
    order.forEach((el, k) => { if (k) expect(follows(order[k - 1], el), `step ${k}`).toBe(true); });
    expect(screen.getAllByTestId(/^daily-card-/)).toHaveLength(5);
    // the horoscope was asked for by Rashi key
    expect(fetchMock.mock.calls.some((c) => String(c[0]).endsWith(`/interpretation/horoscope/${slug}`))).toBe(true);
    // calculated facts shown under "how this reading is made"
    expect(within(reading).getByTestId("vedic-facts")).toHaveTextContent("Saturn");
    expect(within(reading).getByTestId("vedic-panchang")).toHaveTextContent("Rohini");
    // friendly-Rashi links go to Rashi URLs
    const compat = screen.getByRole("heading", { level: 2, name: "Friendly Rashis" }).closest("section")!;
    expect(within(compat).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(z.compatibility.map((c) => `/zodiac/${findRashi(c)!.rashi}`));
    expect(compat).toHaveTextContent("ruled by the same graha or by its natural friends");
    // neighbours
    const nav = screen.getByRole("navigation", { name: /other signs/i });
    expect(within(nav).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([zodiacSigns[(i + 11) % 12], zodiacSigns[(i + 1) % 12]].map((n) => `/zodiac/${n.rashi}`));
    // English names are only display names: no Western system, tropical dates or outer planets anywhere on the page
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/\b(western|tropical|sun sign|pluto|uranus|neptune)\b/i);
    expect(text).not.toMatch(/\b(21 Mar|19 Apr|20 Apr|20 May|21 May|22 Dec|19 Jan|20 Jan) \d{4}\b/); // tropical Sun-sign boundaries
    // Tarot independent of the horoscope
    const before = fetchMock.mock.calls.length;
    fireEvent.click(screen.getByTestId("daily-card-0"));
    expect(await screen.findByTestId("card-reveal")).toBeInTheDocument();
    expect(screen.getByText(`${cap(slug)} overview`)).toBeVisible();
    fireEvent.click(screen.getByTestId("shuffle-cards"));
    await waitFor(() => expect(screen.getByTestId("shuffle-cards")).not.toBeDisabled(), { timeout: 4000 });
    expect(screen.getByText(`${cap(slug)} overview`)).toBeVisible();
    expect(fetchMock.mock.calls.length).toBe(before);
    unmount();
  });

  it.each(zodiacSigns.map((z) => [z.name, z.rashi] as const))("the older URL /zodiac/%s goes to /zodiac/%s", async (oldSlug, rashi) => {
    mount(oldSlug.toLowerCase());
    await screen.findByRole("heading", { level: 1 });
    expect(screen.getByTestId("where")).toHaveTextContent(`/zodiac/${rashi}`);
  });

  it("an unknown sign still shows the not-found page", () => {
    mount("ophiuchus");
    expect(screen.queryByTestId("zodiac-profile")).toBeNull();
    expect(screen.getByRole("link", { name: /./ })).toHaveAttribute("href", "/zodiac");
  });

  it("every friendly-Rashi link leads to a page that renders that Rashi", async () => {
    mount("mesha");
    fireEvent.click(within(screen.getByRole("heading", { level: 2, name: "Friendly Rashis" }).closest("section")!).getByRole("link", { name: "Leo" }));
    expect(screen.getByTestId("where")).toHaveTextContent("/zodiac/simha");
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(`Leo ${zodiacSigns[4].symbol}`);
    expect(screen.getByTestId("zodiac-image")).toHaveAttribute("src", zodiacImages.Leo);
  });
});

describe("Sun ingress on the Rashi page", () => {
  it("Dhanu: the period that starts in December 2026 runs into January 2027 (next Makara Sankranti)", async () => {
    mount("dhanu");
    const leaves = await screen.findByTestId("sun-transit-leaves");
    expect(screen.getByTestId("sun-transit-enters")).toHaveTextContent("Enters: 16 Dec 2026, 10:25 AM IST");
    expect(leaves).toHaveTextContent("Until it enters Capricorn: 14 Jan 2027, 9:11 PM IST");
  });
  it("choosing another year asks the server for that year and shows its dates", async () => {
    mount("mithuna");
    await screen.findByTestId("sun-transit-enters");
    fireEvent.change(screen.getByTestId("sun-transit-year"), { target: { value: "2027" } });
    await waitFor(() => expect(screen.getByTestId("sun-transit-enters")).toHaveTextContent("Enters: 15 Jun 2027"));
    expect(screen.getByTestId("sun-transit-panel")).toHaveTextContent("The Sun in Gemini (Mithuna Rashi), 2027");
    expect(fetchMock.mock.calls.some((c) => String(c[0]).endsWith("/zodiac/sun-ingress?year=2027"))).toBe(true);
  });
  it("if the server cannot calculate the dates the page says so and shows NO fallback dates", async () => {
    sunDown = true;
    mount("mesha");
    expect(await screen.findByTestId("sun-transit-unavailable")).toHaveTextContent("could not be calculated");
    expect(screen.queryByTestId("sun-transit-enters")).toBeNull();
    expect(document.body.textContent).not.toMatch(/Apr 14|14 Apr/);
  });
});
