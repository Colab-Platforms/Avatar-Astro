import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import "@/i18n";
import GuruChartSwitch from "./GuruChartSwitch";

describe("birth chart switch", () => {
  afterEach(cleanup);
  it("is off by default and reports the choice", () => {
    const onChange = vi.fn();
    render(<MemoryRouter><GuruChartSwitch on={false} chart={undefined} onChange={onChange} /></MemoryRouter>);
    const box = screen.getByRole("checkbox", { name: "Use my birth chart" });
    expect(box).not.toBeChecked();
    fireEvent.click(box);
    expect(onChange).toHaveBeenCalledWith(true);
  });
  it("shows the facts used, or asks for missing birth details", () => {
    const { rerender } = render(<MemoryRouter><GuruChartSwitch on chart={{ available: true, timeKnown: true, core: [{ factKey: null, text: "Moon sign: Taurus" }], placements: [] }} onChange={() => {}} /></MemoryRouter>);
    expect(screen.getByText("Moon sign: Taurus")).toBeInTheDocument();
    rerender(<MemoryRouter><GuruChartSwitch on chart={{ available: false, reason: "MISSING_DETAILS" }} onChange={() => {}} /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Add birth details" })).toHaveAttribute("href", "/dashboard/profile");
  });
});
