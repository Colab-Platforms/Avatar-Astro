import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeIndianMobile } from "../order.validation.js";
import { RazorpayPaymentProvider } from "../../payment/payment.provider.js";

test("Indian mobile numbers are accepted however they are usually typed", () => {
  for (const v of ["9876543210", "+91 98765 43210", "+919876543210", "919876543210", "09876543210", "(98765) 43-210", " 98765 43210 "]) assert.equal(normalizeIndianMobile(v), "9876543210", v);
  assert.equal(normalizeIndianMobile("9198765432"), "9198765432", "a number that itself starts with 91 keeps its digits");
  for (const v of ["", "12345", "5876543210", "98765432101", "+1 987 654 3210", "98765abcde", null, 9876543210]) assert.equal(normalizeIndianMobile(v), null, String(v));
});

function provider(orders: object) {
  const p = new RazorpayPaymentProvider({ RAZORPAY_KEY_ID: "rzp_test_x", RAZORPAY_KEY_SECRET: "x" });
  (p as unknown as { client: object }).client = { orders };
  return p;
}

test("a receipt search never returns an order with a different receipt", async () => {
  const items = [{ id: "order_1", receipt: "other", amount: 49900, currency: "INR" }, { id: "order_2", receipt: "mine", amount: "49900", currency: "INR" }];
  assert.deepEqual(await provider({ all: async () => ({ items }) }).findOrderByReceipt("mine"), { providerOrderId: "order_2", amountPaise: 49900, currency: "INR" });
  assert.equal(await provider({ all: async () => ({ items: [items[0]] }) }).findOrderByReceipt("mine"), null);
});

test("when Razorpay cannot answer, the reads throw instead of saying there is nothing", async () => {
  const fail = async () => { throw new Error("down"); };
  await assert.rejects(provider({ all: fail }).findOrderByReceipt("mine"));
  await assert.rejects(provider({ fetchPayments: fail }).readOrderPayments("order_1"));
  await assert.rejects(provider({ fetchPayments: async () => ({}) }).readOrderPayments("order_1"), /Unexpected answer/);
});
