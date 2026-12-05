import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import KnowledgeBasePage from "./pages/KnowledgeBasePage";

const send = vi.fn(async () => ({ changed: 1, held: [{ key: "bg-9", reason: "No themes, so it would never be found." }] }));
const entry = {
  id: "e1", key: "bg-2-47", type: "PASSAGE", title: "Verse", citation: "c", originalText: "x", transliteration: null, meanings: { en: "m" },
  note: null, themes: ["work"], factKey: null, status: "DRAFT", reviewedBy: null, source: { slug: "gita", title: "Gita", edition: null, licence: "CC0", url: null },
};
vi.mock("./api", () => ({
  panelSend: (...a: unknown[]) => send(...(a as [])),
  errorMessage: (e: Error) => e.message,
  usePanel: (path: string) => ({
    data: path.startsWith("/knowledge/entries") ? { items: [entry], total: 1, page: 1 } : path === "/knowledge/sources" ? [entry.source] : ["work"],
    isLoading: false, isPending: false, isError: false, isSuccess: true, error: null, refetch: () => {},
  }),
}));

describe("Knowledge Base bulk publish", () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });
  it("needs a selection and a reviewer, asks to confirm, and lists what was held back", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<QueryClientProvider client={new QueryClient()}><KnowledgeBasePage /></QueryClientProvider>);
    const publish = screen.getByRole("button", { name: "Publish selected" });
    expect(publish).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Select all on this page" }));
    expect(publish).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Reviewer name"), { target: { value: "A Reviewer" } });
    fireEvent.click(publish);
    expect(confirm).toHaveBeenCalled();
    await waitFor(() => expect(send).toHaveBeenCalledWith("POST", "/knowledge/entries/bulk-status", { ids: ["e1"], status: "PUBLISHED", reviewedBy: "A Reviewer" }));
    expect(await screen.findByText(/No themes/)).toBeInTheDocument();
  });
});
