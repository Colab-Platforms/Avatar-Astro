import { test, expect } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import LifeAreaInsights from "../LifeAreaInsights";

test("switches the panel when a tab is clicked", () => {
  render(<LifeAreaInsights zodiac="Leo" name="Asha" lifePath={7} />);
  expect(screen.getByRole("tab", { name: /Love/i })).toHaveAttribute("aria-selected", "true");
  fireEvent.click(screen.getByRole("tab", { name: /Career/i }));
  expect(screen.getByRole("tab", { name: /Career/i })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tabpanel")).toHaveTextContent(/Asha/);
});
