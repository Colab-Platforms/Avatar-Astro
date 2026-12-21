import { describe, expect, it } from "vitest";
import { normaliseCode, validatePayoutForm, type PayoutFormValues } from "./payoutValidation";

const valid = (over: Partial<PayoutFormValues> = {}): PayoutFormValues => ({
  accountHolderName: "Asha Rao",
  accountNumber: "123456789012",
  accountNumberConfirm: "123456789012",
  ifsc: "SBIN0001234",
  accountType: "SAVINGS",
  bankName: "State Bank of India",
  branchName: "",
  pan: "ABCDE1234F",
  nameOnPan: "ASHA RAO",
  gstin: "",
  bankProofType: "CANCELLED_CHEQUE",
  declarationAccepted: true,
  ...over,
});

describe("validatePayoutForm", () => {
  it("accepts a valid form", () => {
    expect(validatePayoutForm(valid())).toBeNull();
  });

  it("accepts an account number pasted with spaces and dashes", () => {
    expect(validatePayoutForm(valid({ accountNumber: "1234 5678-9012", accountNumberConfirm: "123456789012" }))).toBeNull();
  });

  it("accepts lower-case, padded IFSC and PAN", () => {
    expect(validatePayoutForm(valid({ ifsc: " sbin0001234 ", pan: "abcde1234f" }))).toBeNull();
  });

  it("rejects mismatched account numbers", () => {
    expect(validatePayoutForm(valid({ accountNumberConfirm: "123456789013" }))).toMatch(/do not match/);
  });

  it("rejects an 8-digit account number", () => {
    expect(validatePayoutForm(valid({ accountNumber: "12345678", accountNumberConfirm: "12345678" }))).toMatch(/9 to 18/);
  });

  it("rejects a bad IFSC", () => {
    expect(validatePayoutForm(valid({ ifsc: "SBIN1001234" }))).toMatch(/IFSC/);
  });

  it("rejects a GSTIN that does not contain the PAN", () => {
    expect(validatePayoutForm(valid({ gstin: "27ZZZZZ1234F1Z5" }))).toMatch(/PAN/);
  });

  it("requires the declaration", () => {
    expect(validatePayoutForm(valid({ declarationAccepted: false }))).toMatch(/declaration/);
  });
});

describe("normaliseCode", () => {
  it("keeps a pasted code with surrounding spaces whole, upper-cased", () => {
    expect(normaliseCode(" sbin0001234 ", 11)).toBe("SBIN0001234");
  });

  it("drops inner spaces and caps at the field length", () => {
    expect(normaliseCode("abcde 1234f99", 10)).toBe("ABCDE1234F");
  });
});
