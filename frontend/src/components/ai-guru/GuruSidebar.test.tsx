import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import GuruSidebar from "./GuruSidebar";

vi.mock("./GuruMemoryControl", () => ({ default: () => null }));

describe("recent chats", () => {
  it("opens the chat that is tapped", () => {
    const open = vi.fn();
    render(
      <MemoryRouter>
        <GuruSidebar activeTab="consultation" onTabChange={() => {}} onNewConsultation={() => {}} onOpenChat={open}
          chatSessions={[{ id: "c1", text: "Job worry", date: "12/12/2026" }]} savedMantras={[]} activePanel="recent"
          onTogglePanel={() => {}} profile={null} open onClose={() => {}} />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getAllByRole("button", { name: /Job worry/ })[0]); // the sidebar has a desktop and a mobile copy
    expect(open).toHaveBeenCalledWith("c1");
  });
});
