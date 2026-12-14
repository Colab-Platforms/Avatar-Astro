import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NavigationProvider } from "@/context/NavigationContext";
import PalmReading from "../PalmReading";

// Force the workflow (not the "disabled" fallback) so the landing hero renders for this test.
beforeEach(() => { vi.stubEnv("VITE_PALMISTRY_PUBLIC_ENABLED", "1"); });
afterEach(() => { vi.unstubAllEnvs(); });

const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/palm-reading"]}>
        <NavigationProvider>
          <PalmReading />
        </NavigationProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("Palm reading landing", () => {
  it("discloses up front that generating consumes wallet coins (signed-out, no price read)", () => {
    mount();
    expect(screen.getByText(/consumes coins from your wallet/i)).toBeInTheDocument();
  });
});
