import { test, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SunSignLifePathCards from "../SunSignLifePathCards";

test("shows the Sun sign details and life-path working steps", () => {
  render(
    <MemoryRouter>
      <SunSignLifePathCards zodiac="Leo" lifePath={3} dob="2000-04-06" />
    </MemoryRouter>,
  );
  expect(screen.getByTestId("lp-working")).toHaveTextContent("= 3");
  expect(screen.getByText(/Simha/)).toBeInTheDocument();
});
