/** Shared by the admin preview and every customer-facing place that shows an offer. Prices arrive from the server in paise. */
export type GiftRequirement = "SHIPPING_ONLY" | "SUBSCRIBER_BIRTH" | "FAMILY_BIRTH";

export interface OfferGift {
  code: string;
  title: string;
  description: string;
  quantity: number;
  imageUrl: string | null;
  requirement: GiftRequirement;
}

/** 49900 -> "₹499", 49950 -> "₹499.50", 14990000 -> "₹1,49,900". */
export const formatPaise = (paise: number): string =>
  `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

const IST = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
/** Always India time, whatever the device is set to. */
export const fmtIst = (iso: string): string => `${IST.format(new Date(iso))} IST`;

const IST_DATE = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });
/** The day in India, e.g. "29 Dec 2027". */
export const fmtIstDate = (at: string | number): string => IST_DATE.format(new Date(at));
