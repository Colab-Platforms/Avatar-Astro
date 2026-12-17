import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import VimshottariDasha, { fmtRemaining, toBirthRequest } from "../VimshottariDasha";
import KundaliResults from "@/features/kundali/results/KundaliResults";
import { known, unknown } from "@/features/kundali/results/__tests__/fixtures";
import { dashaApi } from "../api";
import type { DashaReport } from "../types";

vi.mock("../api", () => ({ dashaApi: { report: vi.fn() } }));
vi.mock("@/features/guru/AskDivyaSection", () => ({ default: () => null }));

const place = { name: "Mumbai", country: "India", latitude: 19.07, longitude: 72.87, timezone: "Asia/Kolkata" };
const data = (kundali = known) => ({ name: "Asha", zodiac: "Cancer", lifePath: 7, dob: "6 Apr 2000", time: "10:30 AM", place, kundali });

const period = (level: "mahadasha" | "antardasha" | "pratyantardasha", lord: string, s: string, e: string, children?: unknown[]) => ({ lord, level, start: `${s}T00:00:00.000Z`, end: `${e}T00:00:00.000Z`, startLocal: s, endLocal: e, days: 1, ...(children ? { children } : {}) });
const report: DashaReport = {
  engineVersion: "vimshottari-1.0",
  generatedAt: "2026-12-14T06:00:00.000Z",
  timeline: {
    engineVersion: "vimshottari-1.0", yearConvention: "1 dasha year = 365.25 days", timeZone: "Asia/Kolkata", birthUtc: "2000-04-06T05:00:00.000Z",
    nakshatra: { name: "Ashlesha", pada: 2, lord: "Mercury", moonLongitude: 107.5, elapsedFraction: 0.5, remainingFraction: 0.5 },
    balanceAtBirth: { lord: "Mercury", years: 8.5, days: 3104, ymd: { years: 8, months: 6, days: 0 } },
    mahadashas: [
      period("mahadasha", "Mercury", "1997-01-01", "2017-01-01", [period("antardasha", "Mercury", "1997-01-01", "1999-01-01", [period("pratyantardasha", "Mercury", "1997-01-01", "1997-06-01")])]),
      period("mahadasha", "Ketu", "2017-01-01", "2024-01-01"),
      period("mahadasha", "Venus", "2024-01-01", "2044-01-01", [period("antardasha", "Venus", "2024-01-01", "2027-05-01", [period("pratyantardasha", "Venus", "2026-12-01", "2027-02-01")])]),
    ],
  } as DashaReport["timeline"],
  current: {
    asOf: "2026-12-14T06:00:00.000Z",
    mahadasha: { ...period("mahadasha", "Venus", "2024-01-01", "2044-01-01"), remainingDays: 6200 },
    antardasha: { ...period("antardasha", "Venus", "2024-01-01", "2027-05-01"), remainingDays: 138 },
    pratyantardasha: { ...period("pratyantardasha", "Venus", "2026-12-01", "2027-02-01"), remainingDays: 49 },
    upcoming: [{ level: "antardasha", lord: "Sun", parent: "Venus", start: "2027-05-01T00:00:00.000Z", startLocal: "2027-05-01" }, { level: "mahadasha", lord: "Sun", start: "2044-01-01T00:00:00.000Z", startLocal: "2044-01-01" }],
  },
  interpretation: {
    source: "rules", disclaimer: "These readings are traditional interpretations, not predictions or guarantees.",
    birth: { title: "Your birth Nakshatra and starting Mahadasha", text: "Moon in Ashlesha." },
    balance: { title: "Balance", text: "8 years remained." },
    periods: [{ level: "Mahadasha", lord: "Venus", start: "2024-01-01", end: "2044-01-01", summary: "Venus themes.", chartLinks: ["Venus sits in the 7th house."] }],
    upcoming: { title: "Upcoming transitions", items: ["Venus - Sun Antardasha begins on 2027-05-01."] },
    areas: [{ id: "career", title: "Career and professional life", text: "Career text." }],
    opportunities: ["Venus periods: partnerships."], challenges: ["Care around indulgence."], remedies: [{ lord: "Venus", text: "Traditionally: harmony." }],
    advanced: { title: "Advanced Astrology Details", items: [{ label: "Year convention", value: "365.25 days" }] }, chartNote: null,
  },
};

beforeEach(() => { vi.mocked(dashaApi.report).mockReset(); });

const check = async () => {
  vi.mocked(dashaApi.report).mockResolvedValue(report);
  render(<VimshottariDasha data={data()} />);
  fireEvent.click(screen.getByTestId("dasha-check"));
  return screen.findByTestId("dasha-summary");
};

describe("Vimshottari Dasha: check", () => {
  it("shows the title, description and a Check button, and calculates nothing until it is pressed", () => {
    render(<VimshottariDasha data={data()} />);
    expect(screen.getByRole("heading", { name: "Vimshottari Dasha" })).toBeInTheDocument();
    expect(screen.getByText(/traditional 120-year Vimshottari Dasha system/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check your Vimshottari Dasha" })).toBeEnabled();
    expect(dashaApi.report).not.toHaveBeenCalled();
    // Free: no price, no payment wording anywhere.
    expect(document.body.textContent).not.toMatch(/₹|unlock|payment|razorpay/i);
  });

  it("sends only the birth details to the server", async () => {
    await check();
    const sent = vi.mocked(dashaApi.report).mock.calls[0][0] as unknown as Record<string, unknown>;
    expect(Object.keys(sent).sort()).toEqual(["dateOfBirth", "place", "timeOfBirth", "timeUnknown"]);
    expect(sent).toMatchObject({ timeUnknown: false, timeOfBirth: known.birth.timeOfBirth, dateOfBirth: known.birth.dateOfBirth });
    expect(sent.place).toMatchObject({ latitude: known.birth.latitude, longitude: known.birth.longitude, timezone: known.birth.timeZone });
  });

  it("shows a loading state while it calculates", () => {
    vi.mocked(dashaApi.report).mockReturnValue(new Promise(() => {}));
    render(<VimshottariDasha data={data()} />);
    fireEvent.click(screen.getByTestId("dasha-check"));
    expect(screen.getByTestId("dasha-loading")).toBeInTheDocument();
  });

  it("without an exact birth time it explains instead of offering the check", () => {
    expect(toBirthRequest(data(unknown))).toBeNull();
    render(<VimshottariDasha data={data(unknown)} />);
    expect(screen.getByTestId("dasha-needs-time")).toBeInTheDocument();
    expect(screen.queryByTestId("dasha-check")).toBeNull();
  });

  it("a failure shows the error with Try again, and retry works", async () => {
    vi.mocked(dashaApi.report).mockRejectedValueOnce(new Error("Network down")).mockResolvedValue(report);
    render(<VimshottariDasha data={data()} />);
    fireEvent.click(screen.getByTestId("dasha-check"));
    expect(await screen.findByTestId("dasha-load-error")).toHaveTextContent("Network down");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByTestId("dasha-summary")).toBeInTheDocument();
  });

  it("a malformed server answer is an error, not a crash", async () => {
    vi.mocked(dashaApi.report).mockResolvedValue({} as DashaReport);
    render(<VimshottariDasha data={data()} />);
    fireEvent.click(screen.getByTestId("dasha-check"));
    expect(await screen.findByTestId("dasha-load-error")).toBeInTheDocument();
  });
});

describe("Vimshottari Dasha: short result", () => {
  it("shows the Nakshatra, starting Mahadasha and balance, the three current periods and the upcoming changes", async () => {
    await check();
    expect(screen.getByTestId("dasha-nakshatra")).toHaveTextContent("Ashlesha, pada 2");
    expect(screen.getByTestId("dasha-balance")).toHaveTextContent("8 yr 6 mo 0 d");
    expect(screen.getByTestId("current-mahadasha")).toHaveTextContent("Venus");
    expect(screen.getByTestId("current-antardasha")).toHaveTextContent(/left\)/);
    expect(screen.getByTestId("current-pratyantardasha")).toHaveTextContent("Venus");
    expect(screen.getByTestId("dasha-upcoming")).toHaveTextContent(/Venus-Sun on 1 May 2027.*Sun Mahadasha on 1 Jan 2044/);
  });

  it("keeps the detailed report hidden until View full report is pressed, and can hide it again", async () => {
    await check();
    expect(screen.queryByTestId("dasha-full")).toBeNull();
    const toggle = screen.getByRole("button", { name: "View full report" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(await screen.findByTestId("dasha-full")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hide full report" })).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getByRole("button", { name: "Hide full report" }));
    expect(screen.queryByTestId("dasha-full")).toBeNull();
  });
});

describe("Vimshottari Dasha: full report", () => {
  const openFull = async () => { await check(); fireEvent.click(screen.getByTestId("dasha-view-full")); return screen.findByTestId("dasha-full"); };

  it("highlights the current Mahadasha and expands to Antardashas and Pratyantardashas", async () => {
    await openFull();
    const venus = screen.getByTestId("dasha-mahadasha-Venus");
    expect(venus).toHaveAttribute("data-current", "true");
    expect(venus).toHaveAttribute("aria-expanded", "true"); // the running one opens by itself
    const mercury = screen.getByTestId("dasha-mahadasha-Mercury");
    expect(mercury).toHaveAttribute("data-current", "false");
    expect(mercury).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(mercury);
    expect(mercury).toHaveAttribute("aria-expanded", "true");
    const adBtn = within(screen.getByTestId("dasha-timeline")).getAllByTestId("dasha-antardasha-Mercury")[0];
    fireEvent.click(adBtn);
    expect(adBtn).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(mercury);
    expect(mercury).toHaveAttribute("aria-expanded", "false");
  });

  it("has the reading, a collapsed Advanced Astrology Details section, and a non-guarantee disclaimer", async () => {
    await openFull();
    const adv = screen.getByTestId("dasha-advanced") as HTMLDetailsElement;
    expect(adv.open).toBe(false);
    expect(within(adv).getByText("Advanced Astrology Details")).toBeInTheDocument();
    expect(screen.getByText(/not predictions or guarantees/)).toBeInTheDocument();
    expect(screen.getByText("Career and professional life")).toBeInTheDocument();
  });
});

describe("integration with the Janam Kundali", () => {
  it("adds the Dasha section without removing the existing chart zones", () => {
    render(<MemoryRouter><KundaliResults data={data()} onReset={() => {}} /></MemoryRouter>);
    expect(screen.getByTestId("vimshottari-dasha")).toBeInTheDocument();
    expect(screen.getByTestId("bc-results")).toBeInTheDocument();
    expect(screen.getByTestId("zone-deeper")).toBeInTheDocument();
  });
});

describe("remaining-time text", () => {
  it("formats years, months and days", () => {
    expect(fmtRemaining(0)).toBe("ending now");
    expect(fmtRemaining(49)).toBe("1 mo 18 d");
    expect(fmtRemaining(6200)).toMatch(/^16 yr/);
    expect(fmtRemaining(10)).toBe("10 d");
  });
});
