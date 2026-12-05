import test from "node:test";
import assert from "node:assert/strict";
import {
  ok, partial, failed, notSupported, clampConfidence, confidenceBand,
  authoritativeViolations, assertAuthoritativePreserved, AiBoundaryError, textMentionsForbidden,
} from "../../utils/analysisResult.js";

test("status constructors set the right shape", () => {
  const a = ok("v1", { x: 1 }, { confidence: 0.9, warnings: ["dim"] });
  assert.equal(a.status, "OK");
  assert.equal(a.version, "v1");
  assert.deepEqual(a.data, { x: 1 });
  assert.equal(a.confidence, 0.9);
  assert.deepEqual(a.warnings, ["dim"]);
  assert.ok(a.computedAtUtc);

  // low confidence auto-demotes OK -> LOW_CONFIDENCE
  assert.equal(ok("v1", {}, { confidence: 0.2 }).status, "LOW_CONFIDENCE");

  assert.equal(partial("v1", { x: 1 }, ["partial palm"]).status, "PARTIAL");

  const f = failed("v1", "IMAGE_UNSUITABLE", "too blurry");
  assert.equal(f.status, "FAILED");
  assert.equal(f.data, null);
  assert.deepEqual(f.failure, { code: "IMAGE_UNSUITABLE", message: "too blurry" });

  assert.equal(notSupported("v1").status, "NOT_SUPPORTED");
});

test("confidence clamping + banding", () => {
  assert.equal(clampConfidence(-1), 0);
  assert.equal(clampConfidence(2), 1);
  assert.equal(clampConfidence(Number.NaN), 0);
  assert.equal(confidenceBand(0.9), "high");
  assert.equal(confidenceBand(0.5), "medium");
  assert.equal(confidenceBand(0.1), "low");
});

test("authoritativeViolations detects changed, dropped and preserved fields", () => {
  const auth = { line: { id: "heart", length: 0.42 }, confidence: 0.8, status: "DETECTED" };
  // identical echo -> clean
  assert.deepEqual(authoritativeViolations(auth, JSON.parse(JSON.stringify(auth)), ["line.id", "line.length", "confidence", "status"]), []);
  // changed length + confidence -> both flagged
  const tampered = { line: { id: "heart", length: 0.99 }, confidence: 0.99, status: "DETECTED" };
  assert.deepEqual(authoritativeViolations(auth, tampered, ["line.length", "confidence"]).sort(), ["confidence", "line.length"]);
  // dropped field -> flagged (AI must echo, not omit)
  assert.deepEqual(authoritativeViolations(auth, { line: { id: "heart" } }, ["line.length"]), ["line.length"]);
  // numeric near-equality tolerated
  assert.deepEqual(authoritativeViolations({ c: 0.4 }, { c: 0.4 + 1e-12 }, ["c"]), []);
});

test("assertAuthoritativePreserved throws AiBoundaryError on tamper", () => {
  const auth = { score: 25 };
  assert.doesNotThrow(() => assertAuthoritativePreserved(auth, { score: 25, prose: "nice" }, ["score"]));
  assert.throws(() => assertAuthoritativePreserved(auth, { score: 30 }, ["score"]), (e: unknown) => e instanceof AiBoundaryError && (e as AiBoundaryError).violatedFields.includes("score"));
});

test("textMentionsForbidden catches invented feature names", () => {
  // AI claims a 'fate line' that was NOT detected
  assert.deepEqual(textMentionsForbidden("Your fate line shows strong ambition.", ["Fate line", "Sun line"]), ["Fate line"]);
  assert.deepEqual(textMentionsForbidden("Your heart line is warm.", ["Fate line"]), []);
});
