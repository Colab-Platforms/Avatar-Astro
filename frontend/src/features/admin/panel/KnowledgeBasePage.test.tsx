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

const page = () => render(<QueryClientProvider client={new QueryClient()}><KnowledgeBasePage /></QueryClientProvider>);

describe("Knowledge Base forms", () => {
  afterEach(() => { cleanup(); send.mockClear(); });
  it("adds a new source under a slug no existing source uses", async () => {
    page();
    fireEvent.click(screen.getByRole("button", { name: "Sources" }));
    fireEvent.change(document.getElementById("new-source-title")!, { target: { value: "Gita" } });
    fireEvent.click(screen.getByRole("button", { name: "Add source" }));
    await waitFor(() => expect(send).toHaveBeenCalledWith("PUT", "/knowledge/sources/gita-2", { title: "Gita", edition: "", licence: "", url: "" }));
  });
  it("adds an astrology rule with the chart fact chosen from lists", async () => {
    page();
    fireEvent.click(screen.getByRole("button", { name: "Add entry" }));
    fireEvent.click(screen.getByRole("radio", { name: "Astrology rule" }));
    const save = screen.getByRole("button", { name: "Save as draft" });
    expect(save).toBeDisabled();
    const set = (id: string, value: string) => fireEvent.change(document.getElementById(id)!, { target: { value } });
    set("new-entry-source", "gita");
    set("new-kind", "house");
    set("new-value", "Saturn");
    set("new-house", "2");
    set("new-en", "Traditionally linked with patience.");
    fireEvent.click(save);
    await waitFor(() => expect(send).toHaveBeenCalledWith("POST", "/knowledge/entries",
      expect.objectContaining({ key: "rule-planet-saturn-house-2", type: "ASTRO_RULE", factKey: "planet:saturn:house:2", sourceSlug: "gita", themes: [] })));
  });
});

describe("Knowledge Base delete", () => {
  afterEach(() => { cleanup(); send.mockClear(); vi.restoreAllMocks(); });
  it("deletes an entry only after the admin confirms", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    page();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(send).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(send).toHaveBeenCalledWith("DELETE", "/knowledge/entries/e1"));
    expect(confirm).toHaveBeenCalledTimes(2);
  });
  it("deletes a source, with its entries only when it has some", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    page();
    fireEvent.click(screen.getByRole("button", { name: "Sources" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete source" }));
    await waitFor(() => expect(send).toHaveBeenCalledWith("DELETE", "/knowledge/sources/gita"));
  });
});
