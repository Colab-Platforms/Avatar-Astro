import { test } from "node:test";
import assert from "node:assert/strict";
import { validatePayoutInput, maskTail } from "../payout/payout.validation.js";

const valid = (over: Record<string, unknown> = {}) => ({
  accountHolderName: "Asha Rao",
  accountNumber: "123456789012",
  accountNumberConfirm: "123456789012",
  ifsc: "SBIN0001234",
  accountType: "SAVINGS",
  bankName: "State Bank of India",
  pan: "ABCDE1234F",
  nameOnPan: "ASHA RAO",
  bankProofType: "CANCELLED_CHEQUE",
  declarationAccepted: "true",
  ...over,
});

test("valid body is normalised, optional fields become null", () => {
  const out = validatePayoutInput(valid());
  assert.equal(out.accountNumber, "123456789012");
  assert.equal(out.ifsc, "SBIN0001234");
  assert.equal(out.gstin, null);
  assert.equal(out.branchName, null);
  assert.equal(out.accountType, "SAVINGS");
});

test("account number with spaces and dashes is accepted", () => {
  const out = validatePayoutInput(valid({ accountNumber: "1234 5678-9012", accountNumberConfirm: "1234 5678-9012" }));
  assert.equal(out.accountNumber, "123456789012");
});

test("lower-case padded IFSC and PAN are upper-cased", () => {
  const out = validatePayoutInput(valid({ ifsc: "  sbin0001234 ", pan: "abcde1234f" }));
  assert.equal(out.ifsc, "SBIN0001234");
  assert.equal(out.pan, "ABCDE1234F");
});

test("declaration accepted as boolean true", () => {
  assert.doesNotThrow(() => validatePayoutInput(valid({ declarationAccepted: true })));
});

const rejects: [string, Record<string, unknown>][] = [
  ["8-digit account", { accountNumber: "12345678", accountNumberConfirm: "12345678" }],
  ["19-digit account", { accountNumber: "1".repeat(19), accountNumberConfirm: "1".repeat(19) }],
  ["confirm mismatch", { accountNumberConfirm: "123456789013" }],
  ["bad IFSC (5th char not 0)", { ifsc: "SBIN1001234" }],
  ["bad PAN", { pan: "ABCD12345F" }],
  ["missing declaration", { declarationAccepted: undefined }],
  ["unknown account type", { accountType: "NRE" }],
  ["unknown proof type", { bankProofType: "PHOTO" }],
  ["holder name too short", { accountHolderName: "A" }],
  ["missing bank name", { bankName: "" }],
  ["missing name on PAN", { nameOnPan: "" }],
];
for (const [name, over] of rejects) {
  test(`rejects: ${name}`, () => {
    assert.throws(() => validatePayoutInput(valid(over)), (e: any) => e.statusCode === 400);
  });
}

test("GSTIN containing the PAN is accepted", () => {
  assert.equal(validatePayoutInput(valid({ gstin: "27abcde1234f1z5" })).gstin, "27ABCDE1234F1Z5");
});

test("GSTIN with a different PAN is rejected with a PAN message", () => {
  assert.throws(() => validatePayoutInput(valid({ gstin: "27ZZZZZ1234F1Z5" })), (e: any) => e.statusCode === 400 && /PAN/.test(e.message));
});

test("maskTail shows only the last 4", () => {
  assert.equal(maskTail("123456789012"), "XXXXXX9012");
});
