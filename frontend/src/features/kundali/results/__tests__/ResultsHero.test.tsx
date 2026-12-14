import { test, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ResultsHero from "../ResultsHero";
import type { KundaliResult } from "../../types";
import type { PlaceResult } from "@/features/ratna/types";

const place: PlaceResult = {
  id: "delhi",
  name: "Delhi",
  admin1: "Delhi",
  country: "India",
  latitude: 28.6,
  longitude: 77.2,
  timezone: "Asia/Kolkata",
  label: "Delhi, India",
};

test("renders the name, a resolved zodiac and birth facts", () => {
  render(
    <MemoryRouter>
      <ResultsHero name="Asha" zodiac="Leo" lifePath={7} dob="2000-08-15" time="" place={place} kundali={null} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading", { name: /Asha/ })).toBeInTheDocument();
  expect(screen.getByRole("img")).toBeInTheDocument();
  expect(screen.getByText(/Delhi, India/)).toBeInTheDocument();
});

test("a 60-char name still renders in the heading with wordBreak", () => {
  const longName = "A".repeat(60);
  render(
    <MemoryRouter>
      <ResultsHero name={longName} zodiac="Leo" lifePath={7} dob="2000-08-15" time="12:30 PM" place={place} kundali={null} />
    </MemoryRouter>,
  );
  const heading = screen.getByRole("heading", { name: longName });
  expect(heading).toBeInTheDocument();
  expect(heading.style.wordBreak).toBe("break-word");
});

test("handles Sankranti (sun.rashi null) and unknown Moon sign without crashing", () => {
  const sankrantiKundali = {
    sun: { rashi: null, candidates: [{ sign: "Pisces", name: "Meena", hindi: "मीन" }], certain: false, degreeInSign: null, nakshatra: null },
    moon: { rashi: null, candidates: [{ sign: "Cancer", name: "Karka", hindi: "कर्क" }], certain: false, degreeInSign: null, nakshatra: null },
  } as unknown as KundaliResult;

  render(
    <MemoryRouter>
      <ResultsHero
        name="Asha"
        zodiac={sankrantiKundali.sun.candidates[0].sign}
        lifePath={7}
        dob="2000-03-14"
        time=""
        place={place}
        kundali={sankrantiKundali}
      />
    </MemoryRouter>,
  );
  expect(screen.getByRole("img")).toBeInTheDocument();
  expect(screen.getByText(/Moon sign needs birth time|Chandra/i)).toBeInTheDocument();
});
