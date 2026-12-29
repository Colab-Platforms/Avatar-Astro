import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearReturnPath, peekReturnPath, rememberReturnPath } from "./returnPath";

beforeEach(() => sessionStorage.clear());
afterEach(() => vi.useRealTimers());

describe("return path", () => {
  it("gives back a path on this site until it is cleared", () => {
    rememberReturnPath("/subscribe/launch-offer?from=banner#pay");
    expect(peekReturnPath()).toBe("/subscribe/launch-offer?from=banner#pay");
    expect(peekReturnPath()).toBe("/subscribe/launch-offer?from=banner#pay");
    clearReturnPath();
    expect(peekReturnPath()).toBeNull();
  });

  it.each(["https://evil.example/x", "//evil.example", "/\\evil.example", "\\\\evil.example", "javascript:alert(1)", "/\t/evil.example", "/%0a/../..//evil.example\n", "subscribe/x", "", "/" + "a".repeat(600), "/login", "/register?x=1", "/verify-otp", "/google-onboarding", "/reset-password"])(
    "refuses %j, whether it is remembered or already in storage",
    (bad) => {
      rememberReturnPath(bad);
      expect(peekReturnPath()).toBeNull();
      sessionStorage.setItem("mb_return_to", JSON.stringify({ path: bad, at: Date.now() }));
      expect(peekReturnPath()).toBeNull();
    },
  );

  it("is forgotten after an hour", () => {
    vi.useFakeTimers();
    rememberReturnPath("/subscribe/launch-offer");
    vi.advanceTimersByTime(59 * 60_000);
    expect(peekReturnPath()).toBe("/subscribe/launch-offer");
    vi.advanceTimersByTime(2 * 60_000);
    expect(peekReturnPath()).toBeNull();
  });

  it("damaged or blocked storage means no return path, never an error", () => {
    sessionStorage.setItem("mb_return_to", "{not json");
    expect(peekReturnPath()).toBeNull();
    const get = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    const set = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    expect(() => rememberReturnPath("/subscribe/x")).not.toThrow();
    expect(peekReturnPath()).toBeNull();
    get.mockRestore();
    set.mockRestore();
  });
});
