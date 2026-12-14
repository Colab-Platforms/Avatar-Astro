import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "@/i18n";
import GuruFeedback from "./GuruFeedback";

const rate = vi.fn(async (_: unknown) => ({}));
vi.mock("@/lib/guruChat", () => ({ rateGuruReply: (r: unknown) => rate(r) }));

const button = (name: string) => screen.getByRole("button", { name });

describe("GuruFeedback", () => {
  beforeEach(() => rate.mockClear());

  it("only highlights the chosen thumb, with no message", async () => {
    render(<GuruFeedback keys={["a"]} question="q" reply="r" />);
    fireEvent.click(button("Helpful"));
    await waitFor(() => expect(button("Helpful").getAttribute("aria-pressed")).toBe("true"));
    expect(button("Not helpful").getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByText(/thank/i)).toBeNull();
    expect(rate).toHaveBeenCalledWith({ rating: 1, keys: ["a"] });
  });

  it("highlights thumbs down after the reason is sent", async () => {
    render(<GuruFeedback keys={[]} question="q" reply="r" />);
    fireEvent.click(button("Not helpful"));
    fireEvent.click(button("Send"));
    await waitFor(() => expect(button("Not helpful").getAttribute("aria-pressed")).toBe("true"));
    expect(screen.queryByText(/thank/i)).toBeNull();
  });
});
