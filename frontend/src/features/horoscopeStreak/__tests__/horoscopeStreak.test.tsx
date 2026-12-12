import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LOCALES } from "@/i18n/languages";
import { setLanguage } from "@/i18n";
import { useAuthStore } from "@/store/authStore";
import { localDateKey } from "@/lib/karmaScore";
import { STREAK_STORAGE_KEY, reportReadingSeen } from "@/lib/horoscopeStreak";
import HoroscopeStreakPanel from "../HoroscopeStreakPanel";

const signIn = () => useAuthStore.setState({ user: { id: "u1" } as never, accessToken: "t", refreshToken: "r", isAuthenticated: true });
const signOut = () => useAuthStore.setState({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
const dayKey = (offset: number) => { const d = new Date(); d.setDate(d.getDate() - offset); return localDateKey(d); };
const states = () => within(screen.getByTestId("week-tracker")).getAllByRole("listitem").map((li) => li.getAttribute("data-state"));
const value = (id: string) => screen.getByTestId(`${id}-value`).textContent;

beforeAll(() => { window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as never; });
beforeEach(async () => { localStorage.clear(); signIn(); await act(async () => { await setLanguage("en"); }); });

describe("Horoscope streak panel (completes by itself when today's reading is seen)", () => {
  it("starts empty: no completion button, an explanation, zeros, and no day is marked", () => {
    render(<HoroscopeStreakPanel />);
    expect(screen.queryByTestId("complete-horoscope")).toBeNull();
    expect(screen.getByTestId("streak-message")).toHaveTextContent("Complete today's horoscope to start your streak.");
    expect(screen.getByTestId("auto-note")).toHaveTextContent("counts automatically");
    expect([value("streak-current"), value("streak-best"), value("streak-total")]).toEqual(["0", "0", "0"]);
    expect(screen.getByTestId("next-milestone")).toHaveTextContent("0 / 3 days");
    expect(states().filter((s) => s === "done")).toHaveLength(0);
    expect(screen.getByTestId("device-note")).toHaveTextContent("saved on this device");
  });

  it("the week always runs Sunday to Saturday, with today marked and later days upcoming", () => {
    render(<HoroscopeStreakPanel />);
    const items = within(screen.getByTestId("week-tracker")).getAllByRole("listitem");
    expect(items.map((li) => li.getAttribute("data-weekday"))).toEqual(["0", "1", "2", "3", "4", "5", "6"]);
    const names = items.map((li) => li.firstElementChild!.textContent);
    expect(names[0]).toMatch(/^Sun/);
    expect(names[6]).toMatch(/^Sat/);
    expect(items.filter((li) => li.getAttribute("data-state") === "today")).toHaveLength(1);
    const todayIdx = new Date().getDay();
    expect(items.map((li) => li.getAttribute("data-state")).slice(todayIdx + 1).every((s) => s === "upcoming")).toBe(true);
  });

  it("seeing today's reading updates the numbers, the week and the milestone at once, with no refresh", () => {
    render(<HoroscopeStreakPanel />);
    act(() => reportReadingSeen());
    expect(screen.getByTestId("completed-state")).toHaveTextContent("Today's Horoscope Completed");
    expect(screen.getByTestId("completed-state")).toHaveTextContent("Come back tomorrow to continue your streak.");
    expect([value("streak-current"), value("streak-best"), value("streak-total")]).toEqual(["1", "1", "1"]);
    expect(states()[new Date().getDay()]).toBe("done");
    expect(screen.getByTestId("next-milestone")).toHaveTextContent("1 / 3 days");
    expect(JSON.parse(localStorage.getItem(STREAK_STORAGE_KEY)!)).toEqual([localDateKey()]);
  });

  it("two panels on one page (landing and profile) both update from one reading", () => {
    render(<><HoroscopeStreakPanel /><HoroscopeStreakPanel /></>);
    act(() => reportReadingSeen());
    expect(screen.getAllByTestId("streak-current-value").map((e) => e.textContent)).toEqual(["1", "1"]);
  });

  it("reading again, or reopening the page, the same day does not count twice", () => {
    const first = render(<HoroscopeStreakPanel />);
    act(() => { reportReadingSeen(); reportReadingSeen(); });
    first.unmount();
    render(<HoroscopeStreakPanel />); // "reopened"
    act(() => reportReadingSeen());
    expect([value("streak-current"), value("streak-total")]).toEqual(["1", "1"]);
    expect(JSON.parse(localStorage.getItem(STREAK_STORAGE_KEY)!)).toHaveLength(1);
  });

  it("merely rendering the panel (a visit to the landing page, picking a Rashi) records nothing", () => {
    render(<HoroscopeStreakPanel />);
    expect(localStorage.getItem(STREAK_STORAGE_KEY)).toBeNull();
    expect(screen.queryByTestId("completed-state")).toBeNull();
  });

  it("builds on saved days: yesterday and the day before plus today is a streak of 3", () => {
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify([dayKey(2), dayKey(1)]));
    render(<HoroscopeStreakPanel />);
    expect(value("streak-current")).toBe("2"); // still alive until the end of today
    act(() => reportReadingSeen());
    expect(value("streak-current")).toBe("3");
    expect(screen.getByTestId("next-milestone")).toHaveTextContent("3 / 7 days");
    expect(screen.getByTestId("next-milestone")).toHaveTextContent("Days Remaining: 4");
  });

  it("a missed day resets the active streak but keeps the best and the total", () => {
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify([dayKey(6), dayKey(5), dayKey(4), dayKey(2)]));
    render(<HoroscopeStreakPanel />);
    act(() => reportReadingSeen());
    expect([value("streak-current"), value("streak-best"), value("streak-total")]).toEqual(["1", "3", "5"]);
  });

  it("already completed today: says so on load", () => {
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify([dayKey(0)]));
    render(<HoroscopeStreakPanel />);
    expect(screen.getByTestId("completed-state")).toBeInTheDocument();
  });

  it("signed out: the day is recorded just the same, with no sign-in prompt", () => {
    signOut();
    render(<HoroscopeStreakPanel />);
    act(() => reportReadingSeen());
    expect(JSON.parse(localStorage.getItem(STREAK_STORAGE_KEY)!)).toEqual([localDateKey()]);
    expect(screen.getByTestId("completed-state")).toBeInTheDocument();
    expect(screen.queryByTestId("sign-in-to-save")).toBeNull();
    expect(value("streak-current")).toBe("1");
  });

  it("has no points, rewards or wallet, and makes no network request", () => {
    const spy = vi.spyOn(globalThis, "fetch");
    render(<HoroscopeStreakPanel />);
    act(() => reportReadingSeen());
    expect(screen.getByTestId("streak-panel").textContent).not.toMatch(/point|reward|wallet|bonus/i);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe("translations", () => {
  const dict = (c: string) => JSON.parse(readFileSync(join(process.cwd(), "src", "i18n", "locales", `${c}.json`), "utf8"));
  it("every streak string exists in all ten languages with the same placeholders, and the old points section is gone", async () => {
    const en = dict("en").streak as Record<string, string>;
    const ph = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort().join();
    for (const l of LOCALES) {
      const d = dict(l.code);
      expect(d.points, `${l.code}.points removed`).toBeUndefined();
      for (const [k, v] of Object.entries(en)) { expect(d.streak[k], `${l.code}.${k}`).toBeTruthy(); expect(ph(d.streak[k]), `${l.code}.${k}`).toBe(ph(v)); }
      expect(JSON.stringify(d.streak)).not.toMatch(/[०-९০-৯௦-௯౦-౯೦-೯൦-൯੦-੯૦-૯]/);
    }
    await act(async () => { await setLanguage("ta"); });
    const { container } = render(<HoroscopeStreakPanel />);
    expect(container.textContent).not.toMatch(/streak\.[a-zA-Z]+/);
    expect(container.textContent).toContain(dict("ta").streak.dailyStreak);
  });
});
