// Rupee text to paise and back. String and integer arithmetic only: no floating point ever touches a price.

export const MIN_PRICE_PAISE = 100; // Razorpay's documented minimum, Rs 1
export const MAX_PRICE_PAISE = 10_000_000; // Rs 1,00,000: our own guard against typing errors

const PLAIN = /^\d+(?:\.\d{1,2})?$/;
const INDIAN = /^\d{1,2}(?:,\d{2})*,\d{3}(?:\.\d{1,2})?$/; // 1,00,000.00
const WESTERN = /^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/; // 100,000.00

export type MoneyResult = { ok: true; paise: number } | { ok: false; error: string };

export function parseRupeesToPaise(input: unknown): MoneyResult {
  if (typeof input !== "string" || !input.trim()) return { ok: false, error: "Enter a price in rupees, for example 499 or 499.50." };
  const text = input.trim().replace(/^₹\s*/, "");
  if (!PLAIN.test(text) && !INDIAN.test(text) && !WESTERN.test(text)) {
    return { ok: false, error: "Enter a price in rupees with at most two decimals, for example 499 or 499.50." };
  }
  const [whole, fraction = ""] = text.replace(/,/g, "").split(".");
  const rupees = whole.replace(/^0+(?=\d)/, "");
  const paise = rupees.length > 7 ? Infinity : Number(rupees) * 100 + Number(fraction.padEnd(2, "0"));
  if (paise < MIN_PRICE_PAISE || paise > MAX_PRICE_PAISE) return { ok: false, error: "The price must be between ₹1 and ₹1,00,000." };
  return { ok: true, paise };
}

/** 49900 -> "499", 49950 -> "499.50". The form the price field shows and parseRupeesToPaise accepts. */
export function paiseToRupees(paise: number): string {
  const rest = paise % 100;
  const rupees = (paise - rest) / 100;
  return rest === 0 ? String(rupees) : `${rupees}.${String(rest).padStart(2, "0")}`;
}

/** 14990000 -> "₹1,49,900". For people to read, never to parse. */
export function formatRupees(paise: number): string {
  const rest = paise % 100;
  const rupees = ((paise - rest) / 100).toLocaleString("en-IN");
  return rest === 0 ? `₹${rupees}` : `₹${rupees}.${String(rest).padStart(2, "0")}`;
}
