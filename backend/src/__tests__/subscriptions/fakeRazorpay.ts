// A stand-in for Razorpay with the failures that matter: it can be unreachable, and it can create an order and then never answer.
// It deliberately does NOT treat `receipt` as unique, because that has not been proven against the real API yet (matrix row 36).
import crypto from "node:crypto";
import { RazorpayPaymentProvider } from "../../modules/payment/payment.provider.js";
import type { CreateOrderParams, CreateOrderResult, FetchPaymentResult, PaymentLookup, PaymentProviderAdapter, ProviderOrder } from "../../modules/payment/payment.provider.js";

const KEY_SECRET = "fake_key_secret";
const WEBHOOK_SECRET = "fake_webhook_secret";
const hmac = (secret: string, body: string) => crypto.createHmac("sha256", secret).update(body).digest("hex");

export class FakeRazorpay implements PaymentProviderAdapter, PaymentLookup {
  orders: { id: string; receipt: string; amountPaise: number }[] = [];
  payments: FetchPaymentResult[] = [];
  down = false;
  /** "lost": the order is created but the answer never arrives. "refused": nothing is created. */
  nextCreate: "ok" | "lost" | "refused" = "ok";
  createDelayMs = 0;
  reads = 0;
  /** The real signature code, with made-up secrets, so a forged or altered message is really refused. */
  private real = new RazorpayPaymentProvider({ RAZORPAY_KEY_ID: "rzp_test_fake", RAZORPAY_KEY_SECRET: KEY_SECRET, RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET });
  private n = 0;

  isConfigured() { return true; }
  getPublishableKey() { return "rzp_test_fake"; }
  async createOrder(p: CreateOrderParams): Promise<CreateOrderResult> {
    const mode = this.nextCreate;
    this.nextCreate = "ok";
    if (this.createDelayMs) await new Promise((r) => setTimeout(r, this.createDelayMs));
    if (this.down || mode === "refused") throw new Error("fake: refused");
    const o = { id: `order_fake${++this.n}_${Math.random().toString(36).slice(2, 8)}`, receipt: p.receipt, amountPaise: p.amountPaise };
    this.orders.push(o);
    if (mode === "lost") throw new Error("fake: timed out");
    return { providerOrderId: o.id, amountPaise: o.amountPaise, currency: "INR" };
  }
  async findOrderByReceipt(receipt: string): Promise<CreateOrderResult | null> {
    this.reads++;
    if (this.down) throw new Error("fake: unreachable");
    const o = this.orders.find((x) => x.receipt === receipt);
    return o ? { providerOrderId: o.id, amountPaise: o.amountPaise, currency: "INR" } : null;
  }
  async readOrder(id: string): Promise<ProviderOrder | null> {
    this.reads++;
    if (this.down) throw new Error("fake: unreachable");
    const o = this.orders.find((x) => x.id === id);
    return o ? { providerOrderId: o.id, receipt: o.receipt, amountPaise: o.amountPaise, currency: "INR" } : null;
  }
  async readOrderPayments(id: string): Promise<FetchPaymentResult[]> {
    this.reads++;
    if (this.down) throw new Error("fake: unreachable");
    return this.payments.filter((p) => p.providerOrderId === id);
  }
  async fetchOrderPayments(id: string) { return this.down ? [] : this.payments.filter((p) => p.providerOrderId === id); }
  async fetchPayment(id: string) {
    this.reads++;
    const p = this.payments.find((x) => x.id === id);
    if (this.down || !p) throw new Error("fake: unreachable");
    return p;
  }
  verifyCheckoutSignature(p: { orderId: string; paymentId: string; signature: string }) { return this.real.verifyCheckoutSignature(p); }
  verifyWebhookSignature(raw: Buffer | string, signature: string) { return this.real.verifyWebhookSignature(raw, signature); }
  signCheckout(orderId: string, paymentId: string) { return hmac(KEY_SECRET, `${orderId}|${paymentId}`); }
  signWebhook(raw: string) { return hmac(WEBHOOK_SECRET, raw); }

  pay(providerOrderId: string, status: FetchPaymentResult["status"] = "captured", over: Partial<FetchPaymentResult> = {}): FetchPaymentResult {
    const o = this.orders.find((x) => x.id === providerOrderId)!;
    const p: FetchPaymentResult = { id: `pay_fake${++this.n}_${Math.random().toString(36).slice(2, 8)}`, providerOrderId, amountPaise: o.amountPaise, currency: "INR", status, captured: status === "captured", ...over };
    this.payments.push(p);
    return p;
  }
}
