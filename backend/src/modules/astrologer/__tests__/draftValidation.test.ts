import { test } from "node:test";
import assert from "node:assert/strict";

// Prisma adapter is built at import time; this test never queries.
process.env.DATABASE_URL ||= "postgresql://test:test@localhost:5432/test";
process.env.JWT_SECRET ||= "test-only-jwt-secret";

test("draft field validation mirrors the application form limits", async () => {
  const { validateDraftValue: v } = await import("../astrologer.service.js");
  assert.equal(v("phone", "9876543210"), "9876543210");
  assert.equal(v("phone", ""), "");
  assert.throws(() => v("phone", "98ab76"));
  assert.throws(() => v("phone", "123"));
  assert.equal(v("phone", "447911123456"), "447911123456");
  assert.throws(() => v("phone", "1".repeat(16)));
  assert.equal(v("fullLegalName", " Demo Applicant "), "Demo Applicant");
  assert.throws(() => v("fullLegalName", "Demo 123"));
  assert.throws(() => v("displayName", "A".repeat(41)));
  assert.throws(() => v("email", "not-an-email"));
  assert.equal(v("city", "Pune"), "Pune");
  assert.throws(() => v("city", "Pu1ne@#"));
  assert.throws(() => v("bio", "x".repeat(501)));
  assert.equal(v("bio", "x".repeat(500)), "x".repeat(500));
  assert.throws(() => v("certificationsText", "x".repeat(151)));
  assert.equal(v("yearsOfExperience", "8"), 8);
  assert.equal(v("yearsOfExperience", 0), 0);
  assert.throws(() => v("yearsOfExperience", 61));
  assert.throws(() => v("yearsOfExperience", "abc"));
  assert.throws(() => v("yearsOfExperience", 2.5));
  assert.deepEqual(v("languages", ["Hindi", "English"]), ["Hindi", "English"]);
  assert.throws(() => v("languages", ["Hindi1"]));
  assert.throws(() => v("languages", Array(11).fill("Hindi")));
  assert.throws(() => v("bio", 123));
});
