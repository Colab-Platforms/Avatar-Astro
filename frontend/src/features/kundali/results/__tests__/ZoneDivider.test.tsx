import { test, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import ZoneDivider from "../ZoneDivider";

test("renders the zone label and caption", () => {
  render(<ZoneDivider label="Your Profile" caption="General guidance for your sign & number" />);
  expect(screen.getByText("Your Profile")).toBeInTheDocument();
  expect(screen.getByText(/General guidance/)).toBeInTheDocument();
});

test("uses no white text", () => {
  const { container } = render(<ZoneDivider label="Your Profile" />);
  expect(container.innerHTML).not.toMatch(/#fff|rgb\(255,\s?255,\s?255/i);
});
