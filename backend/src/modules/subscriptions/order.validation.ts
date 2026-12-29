import { invalidFields } from "./offer.validation.js";

export interface Contact { name: string; email: string; phone: string }
export interface CreateOrderInput { offerId: string; versionId: string; contact: Contact; idempotencyKey: string }

const text = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim() : "");

/** "+91 98765 43210", "098765 43210" and "9876543210" are the same Indian mobile number. Null when it is not one. */
export function normalizeIndianMobile(v: unknown): string | null {
  const digits = text(v).replace(/[\s()-]/g, "").replace(/^(?:\+91|0091|91(?=\d{10}$)|0)/, "");
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** The three fields Razorpay Checkout hands to the page. */
export interface CheckoutProof { paymentId: string; orderId: string; signature: string }
export function parseCheckoutProof(body: unknown): CheckoutProof {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const get = (key: string) => (typeof b[key] === "string" && (b[key] as string).length <= 200 ? (b[key] as string) : "");
  return { paymentId: get("razorpay_payment_id"), orderId: get("razorpay_order_id"), signature: get("razorpay_signature") };
}

/** Anything about price, plan or gifts in the body is ignored: those come only from the published version. */
export function parseCreateOrder(body: unknown): CreateOrderInput {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const c = (b.contact && typeof b.contact === "object" ? b.contact : {}) as Record<string, unknown>;
  const fields: Record<string, string> = {};
  const name = text(c.name);
  const email = text(c.email).toLowerCase();
  const phone = normalizeIndianMobile(c.phone);
  if (name.length < 2 || name.length > 80) fields["contact.name"] = "Enter your full name.";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fields["contact.email"] = "Enter a valid email address.";
  if (!phone) fields["contact.phone"] = "Enter a 10-digit Indian mobile number.";
  if (b.acceptedTerms !== true) fields.acceptedTerms = "Accept the terms to continue.";
  const id = (key: string, max = 60) => { const v = text(b[key]); if (!v || v.length > max) fields[key] = "This is required."; return v; };
  const out = { offerId: id("offerId"), versionId: id("versionId"), idempotencyKey: id("idempotencyKey", 80), contact: { name, email, phone: phone ?? "" } };
  if (Object.keys(fields).length) throw invalidFields(fields);
  return out;
}
