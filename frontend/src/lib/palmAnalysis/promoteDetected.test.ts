import { describe, it, expect } from "vitest";
import { promoteDetectedLines } from "./promoteDetected";

const path = [{ u: 0.2, v: 0.2 }, { u: 0.5, v: 0.5 }, { u: 0.8, v: 0.85 }];

describe("promoteDetectedLines", () => {
  it("promotes a DETECTED auto line to USER_CONFIRMED with characteristics and no confidence", () => {
    const out = promoteDetectedLines(
      { head: { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.4, path, limitations: ["x"] } },
      1,
    );
    expect(out.head?.provenance).toBe("USER_CONFIRMED");
    expect(out.head?.status).toBe("DETECTED");
    expect(out.head?.confidence).toBeUndefined();
    expect(out.head?.characteristics?.length).toBeDefined();
    expect(out.head?.characteristics?.shape).toBeDefined();
    expect(out.head?.characteristics?.direction).toBeDefined(); // head gets direction
    expect(out.head?.path).toEqual(path);
  });

  it("does not attach direction to non-head lines", () => {
    const out = promoteDetectedLines(
      { heart: { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.4, path } }, 1);
    expect(out.heart?.characteristics?.direction).toBeUndefined();
  });

  it("leaves UNCERTAIN lines unchanged", () => {
    const line = { status: "UNCERTAIN", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.3, path } as const;
    const out = promoteDetectedLines({ life: line }, 1);
    expect(out.life).toEqual(line);
  });

  it("leaves already-confirmed/traced lines unchanged", () => {
    const line = { status: "DETECTED", provenance: "USER_TRACED", characteristics: { length: "long" }, path } as const;
    const out = promoteDetectedLines({ head: line }, 1);
    expect(out.head).toEqual(line);
  });

  it("leaves a detected line with an unmeasurable path un-promoted", () => {
    const bad = { status: "DETECTED" as const, provenance: "AUTOMATICALLY_DETECTED" as const, confidence: 0.4, path: [{ u: 0.5, v: 0.5 }] };
    const out = promoteDetectedLines({ head: bad }, 1);
    expect(out.head).toEqual(bad); // measureTrace throws → untouched
  });

  it("produces an observation-valid shape (USER_CONFIRMED has no confidence)", () => {
    const out = promoteDetectedLines(
      { head: { status: "DETECTED", provenance: "AUTOMATICALLY_DETECTED", confidence: 0.4, path } }, 1);
    expect("confidence" in out.head!).toBe(false);
  });
});
