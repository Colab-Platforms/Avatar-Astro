import { describe, it, expect } from "vitest";
import { cleanNameInput, isValidBirthDate, isValidName, isValidTime, localToday } from "./inputRules";

describe("name rules", () => {
  it("drops digits and symbols as they are typed", () => {
    expect(cleanNameInput("Ra1hul@ 23")).toBe("Rahul ");
    expect(cleanNameInput("12345")).toBe("");
    expect(cleanNameInput("  Anita")).toBe("Anita");
    expect(cleanNameInput("Mary-Jane O'Neil Jr.")).toBe("Mary-Jane O'Neil Jr.");
  });

  it("keeps letters of any script by default, and only A-Z when asked", () => {
    expect(cleanNameInput("राहुल")).toBe("राहुल");
    expect(cleanNameInput("राहुल Rahul", { latinOnly: true })).toBe(" Rahul".trimStart());
  });

  it("accepts real names and rejects numbers, symbols and empty input", () => {
    for (const ok of ["Rahul", "Rahul Sharma", "D'Souza", "Anne-Marie", "राहुल"]) expect(isValidName(ok)).toBe(true);
    for (const bad of ["", "   ", "1234", "Rahul1", "Rahul@", "-Rahul", ".", "राहुल"].slice(0, 7)) expect(isValidName(bad)).toBe(false);
    expect(isValidName("राहुल", { latinOnly: true })).toBe(false);
  });
});

describe("date and time rules", () => {
  it("accepts only real past dates of birth from 1900", () => {
    expect(isValidBirthDate("1990-05-14", { today: "2026-12-10" })).toBe(true);
    expect(isValidBirthDate("2026-12-10", { today: "2026-12-10" })).toBe(true);
    expect(isValidBirthDate("2026-12-11", { today: "2026-12-10" })).toBe(false);
    expect(isValidBirthDate("1899-12-31", { today: "2026-12-10" })).toBe(false);
    expect(isValidBirthDate("2023-02-29", { today: "2026-12-10" })).toBe(false);
    expect(isValidBirthDate("14/05/1990", { today: "2026-12-10" })).toBe(false);
    expect(isValidBirthDate("", { today: "2026-12-10" })).toBe(false);
  });

  it("accepts only 24-hour HH:mm times", () => {
    expect(isValidTime("00:00")).toBe(true);
    expect(isValidTime("23:59")).toBe(true);
    expect(isValidTime("24:00")).toBe(false);
    expect(isValidTime("7:30")).toBe(false);
    expect(isValidTime("ab:cd")).toBe(false);
  });

  it("uses the local calendar date for today", () => {
    expect(localToday(new Date(2026, 11, 10, 2, 0))).toBe("2026-12-10");
  });
});
