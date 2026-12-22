import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

process.env.PAYOUT_ENCRYPTION_KEY = randomBytes(32).toString("base64");
const { encryptField, decryptField, isFieldCryptoConfigured } = await import("../../../utils/fieldCrypto.js");

test("round-trips a value", () => {
  assert.equal(decryptField(encryptField("123456789012")), "123456789012");
});

test("same input encrypts differently each time", () => {
  const a = encryptField("ABCDE1234F");
  const b = encryptField("ABCDE1234F");
  assert.notEqual(a, b);
  assert.ok(a.startsWith("v1:"));
  assert.ok(b.startsWith("v1:"));
});

test("stored value does not contain the plain text", () => {
  assert.ok(!encryptField("123456789012").includes("123456789012"));
});

test("tampered ciphertext throws", () => {
  const parts = encryptField("123456789012").split(":");
  const ct = parts[3];
  parts[3] = (ct[0] === "A" ? "B" : "A") + ct.slice(1);
  assert.throws(() => decryptField(parts.join(":")));
});

test("missing key: not configured and encrypt throws", () => {
  const saved = process.env.PAYOUT_ENCRYPTION_KEY;
  delete process.env.PAYOUT_ENCRYPTION_KEY;
  try {
    assert.equal(isFieldCryptoConfigured(), false);
    assert.throws(() => encryptField("x"), /PAYOUT_ENCRYPTION_KEY/);
  } finally {
    process.env.PAYOUT_ENCRYPTION_KEY = saved;
  }
});

test("a 16-byte key counts as not configured", () => {
  const saved = process.env.PAYOUT_ENCRYPTION_KEY;
  process.env.PAYOUT_ENCRYPTION_KEY = randomBytes(16).toString("base64");
  try {
    assert.equal(isFieldCryptoConfigured(), false);
  } finally {
    process.env.PAYOUT_ENCRYPTION_KEY = saved;
  }
});
