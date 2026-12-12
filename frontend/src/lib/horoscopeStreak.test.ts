import { beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "@testing-library/react";
import { useAuthStore } from "@/store/authStore";
import { completeToday, getDays, loadDays, MILESTONES, nextMilestone, recordToday, reportReadingSeen, STREAK_STORAGE_KEY, subscribeDays, summarize, weekSundayFirst } from "./horoscopeStreak";

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h, 0, 0);
beforeEach(() => localStorage.clear());

describe("horoscope streak (browser-kept, same functions as Karma Sankhya)", () => {
  it("starts empty", () => {
    const s = summarize([], at(2026, 11, 12));
    expect([s.currentStreak, s.bestStreak, s.totalDays, s.completedToday]).toEqual([0, 0, 0, false]);
    expect(s.week).toHaveLength(7);
    expect(s.week[4]).toMatchObject({ isToday: true, completed: false }); // 12 Nov 2026 is a Thursday
  });

  it("first day starts a streak of 1; the next day makes 2; completing again the same day changes nothing", () => {
    let d = completeToday([], at(2026, 11, 12));
    expect(summarize(d, at(2026, 11, 12)).currentStreak).toBe(1);
    expect(completeToday(d, at(2026, 11, 12, 20))).toBe(d); // same list, nothing written again
    d = completeToday(d, at(2026, 11, 13));
    const s = summarize(d, at(2026, 11, 13));
    expect([s.currentStreak, s.bestStreak, s.totalDays, s.completedToday]).toEqual([2, 2, 2, true]);
  });

  it("a missed full day restarts the streak, but best and total are kept", () => {
    let d: string[] = [];
    for (const day of [1, 2, 3]) d = completeToday(d, at(2026, 11, day));
    d = completeToday(d, at(2026, 11, 6));
    const s = summarize(d, at(2026, 11, 6));
    expect([s.currentStreak, s.bestStreak, s.totalDays]).toEqual([1, 3, 4]);
  });

  it("a streak is still alive on the day after the last completion, and has lapsed two days later (best is kept)", () => {
    const d = completeToday(completeToday([], at(2026, 11, 1)), at(2026, 11, 2));
    expect(summarize(d, at(2026, 11, 3)).currentStreak).toBe(2);
    const lapsed = summarize(d, at(2026, 11, 4));
    expect([lapsed.currentStreak, lapsed.bestStreak, lapsed.totalDays]).toEqual([0, 2, 2]);
  });

  it("crosses month and year boundaries", () => {
    let d = completeToday([], at(2026, 12, 31));
    d = completeToday(d, at(2027, 1, 1));
    expect(summarize(d, at(2027, 1, 1)).currentStreak).toBe(2);
  });

  it("the week tracker marks completed days and today, Sunday first, with the rest of the week upcoming", () => {
    let d: string[] = [];
    for (const day of [8, 10, 12]) d = completeToday(d, at(2026, 11, day)); // Sun 8, Tue 10, Thu 12
    const s = summarize(d, at(2026, 11, 12));
    expect(s.week.map((x) => x.date)).toEqual(["2026-11-08", "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14"]);
    expect(s.week.map((x) => x.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(s.week.filter((x) => x.completed).map((x) => x.date)).toEqual(["2026-11-08", "2026-11-10", "2026-11-12"]);
    expect(s.week.map((x) => x.isFuture)).toEqual([false, false, false, false, false, true, true]);
    expect(s.week.filter((x) => x.isToday).map((x) => x.date)).toEqual(["2026-11-12"]);
  });

  it("next milestone shows days only: progress and what is left", () => {
    expect(MILESTONES).toEqual([3, 7, 14, 30, 60, 100]);
    expect(nextMilestone(0)).toEqual({ days: 3, progress: 0, remaining: 3 });
    expect(nextMilestone(5)).toEqual({ days: 7, progress: 5, remaining: 2 });
    expect(nextMilestone(7)).toEqual({ days: 14, progress: 7, remaining: 7 });
    expect(nextMilestone(100)).toBeNull();
    expect(Object.keys(nextMilestone(5)!)).not.toContain("bonus");
  });

  it("is saved under an iv_ key (cleared on sign-out) and reloads; unreadable storage is treated as empty", () => {
    expect(STREAK_STORAGE_KEY.startsWith("iv_")).toBe(true); // same key as before, so days saved earlier are still read
    completeToday([], at(2026, 11, 12));
    expect(loadDays()).toEqual(["2026-11-12"]);
    localStorage.setItem(STREAK_STORAGE_KEY, "not json");
    expect(loadDays()).toEqual([]);
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(["2026-11-12", "2026-11-12", "bad", 5, "2026-11-11"]));
    expect(loadDays()).toEqual(["2026-11-11", "2026-11-12"]);
  });
});

const DOW = (days: string[], today: Date) => weekSundayFirst(days, today).map((w) => new Date(w.date + "T12:00:00").getDay());

describe("weekly progress is always Sunday to Saturday", () => {
  it("on every day of a week the same Sunday-first seven days are shown", () => {
    for (let day = 8; day <= 14; day++) {
      const w = weekSundayFirst([], at(2026, 11, day));
      expect(w.map((x) => x.date), `on ${day} Nov`).toEqual(["2026-11-08", "2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14"]);
      expect(DOW([], at(2026, 11, day))).toEqual([0, 1, 2, 3, 4, 5, 6]);
    }
  });
  it("Saturday is the last day; Sunday starts a new week, so last week's marks are gone but the streak runs on", () => {
    const d = completeToday(completeToday([], at(2026, 11, 13)), at(2026, 11, 14)); // Fri, Sat
    expect(summarize(d, at(2026, 11, 14)).week[6]).toMatchObject({ date: "2026-11-14", completed: true, isToday: true });
    const sun = summarize(completeToday(d, at(2026, 11, 15)), at(2026, 11, 15));
    expect(sun.week[0]).toMatchObject({ date: "2026-11-15", completed: true, isToday: true });
    expect(sun.week.filter((x) => x.completed)).toHaveLength(1);
    expect(sun.currentStreak).toBe(3);
  });
  it("crosses month end and year end", () => {
    expect(weekSundayFirst([], at(2026, 12, 31)).map((x) => x.date)).toEqual(["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
    expect(weekSundayFirst([], at(2026, 11, 30)).map((x) => x.date)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
  });
  it("late or early in the day is still the same local date", () => {
    expect(weekSundayFirst([], at(2026, 11, 12, 23))[4].isToday).toBe(true);
    expect(weekSundayFirst([], at(2026, 11, 12, 0))[4].isToday).toBe(true);
  });
});

describe("recording a day from the reading (shared live store)", () => {
  const signIn = (on: boolean) => useAuthStore.setState({ user: on ? ({ id: "u" } as never) : null, accessToken: on ? "t" : null, refreshToken: null, isAuthenticated: on });
  beforeEach(() => signIn(true));

  it("seeing the reading records today once and notifies listeners; a repeat changes nothing", () => {
    const seen = vi.fn();
    const off = subscribeDays(seen);
    act(() => reportReadingSeen(at(2026, 11, 12)));
    expect(getDays()).toEqual(["2026-11-12"]);
    expect(seen).toHaveBeenCalled();
    const before = getDays();
    act(() => reportReadingSeen(at(2026, 11, 12, 20)));
    expect(getDays()).toBe(before);
    expect(JSON.parse(localStorage.getItem(STREAK_STORAGE_KEY)!)).toEqual(["2026-11-12"]);
    off();
  });
  it("next day increments; a skipped day restarts; best never decreases; total counts unique dates", () => {
    for (const d of [1, 2, 3]) act(() => reportReadingSeen(at(2026, 11, d)));
    expect(summarize(getDays(), at(2026, 11, 3)).currentStreak).toBe(3);
    act(() => reportReadingSeen(at(2026, 11, 6)));
    const s = summarize(getDays(), at(2026, 11, 6));
    expect([s.currentStreak, s.bestStreak, s.totalDays]).toEqual([1, 3, 4]);
    act(() => reportReadingSeen(at(2026, 11, 6)));
    expect(summarize(getDays(), at(2026, 11, 6)).totalDays).toBe(4);
  });
  it("signed out: the day is recorded too (the streak is device-local), with no sign-in step", () => {
    signIn(false);
    act(() => reportReadingSeen(at(2026, 11, 12)));
    expect(getDays()).toEqual(["2026-11-12"]);
    act(() => reportReadingSeen(at(2026, 11, 12, 18)));
    expect(getDays()).toEqual(["2026-11-12"]);
    act(() => reportReadingSeen(at(2026, 11, 13)));
    expect(summarize(getDays(), at(2026, 11, 13)).currentStreak).toBe(2);
  });
  it("uses the local calendar date: 23:30 local and 00:30 local the next day are different days, whatever UTC says", () => {
    act(() => reportReadingSeen(new Date(2026, 10, 12, 23, 30)));
    act(() => reportReadingSeen(new Date(2026, 10, 13, 0, 30)));
    expect(getDays()).toEqual(["2026-11-12", "2026-11-13"]);
  });
  it("follows storage: clearing it (sign-out clears iv_ keys) empties the streak", () => {
    act(() => reportReadingSeen(at(2026, 11, 12)));
    expect(getDays()).toHaveLength(1);
    localStorage.removeItem(STREAK_STORAGE_KEY);
    expect(getDays()).toEqual([]);
  });
});

describe("signing in and out never deletes completed days (the streak belongs to the device)", () => {
  const sess = { user: { id: "u1" } as never, accessToken: "a", refreshToken: "r" };
  it("sign in, sign out, sign in again, with a refresh and Rashi switches in between: the same dates remain", async () => {
    const { useAuthStore, clearPersonalLocalData } = await import("@/store/authStore");
    useAuthStore.getState().logout();
    act(() => reportReadingSeen(at(2026, 11, 10))); // read while signed out
    useAuthStore.getState().setSession(sess); // sign in
    act(() => reportReadingSeen(at(2026, 11, 11)));
    expect(getDays()).toEqual(["2026-11-10", "2026-11-11"]);
    localStorage.setItem("iv_something_personal", "x"); // other personal data IS cleared
    useAuthStore.getState().logout(); // sign out
    expect(localStorage.getItem("iv_something_personal")).toBeNull();
    expect(getDays()).toEqual(["2026-11-10", "2026-11-11"]);
    expect(JSON.parse(localStorage.getItem(STREAK_STORAGE_KEY)!)).toEqual(["2026-11-10", "2026-11-11"]);
    clearPersonalLocalData(); // direct clean-up too
    expect(loadDays()).toEqual(["2026-11-10", "2026-11-11"]); // a page refresh re-reads storage
    useAuthStore.getState().setSession(sess); // sign in again
    act(() => reportReadingSeen(at(2026, 11, 12)));
    expect(summarize(getDays(), at(2026, 11, 12)).currentStreak).toBe(3);
  });
});
