import type { GiftStatus } from "./api";

/** One wording for every place that says where a parcel is. */
export const GIFT_STATUS: Record<GiftStatus, { title: string; text: string }> = {
  NEEDS_DETAILS: { title: "We need some details", text: "Once we have them, we can prepare your gifts." },
  NEEDS_CLARIFICATION: { title: "We have a question about your details", text: "Please check what our team asked, so we can continue." },
  DETAILS_SENT: { title: "We have your details", text: "Our team will check them and start preparing your gifts." },
  PREPARING: { title: "We are preparing your gifts", text: "They will be sent together in one parcel." },
  SHIPPED: { title: "Your gifts are on their way", text: "All your gifts are in one parcel." },
  DELIVERED: { title: "Delivered", text: "We hope you enjoy your gifts." },
  DELAYED: { title: "There is a delay with your parcel", text: "Our team is looking into it and will contact you." },
  CANCELLED: { title: "This parcel was cancelled", text: "The purchase was refunded." },
};

/** What the customer has to do now, if anything. */
export const GIFT_ACTION: Partial<Record<GiftStatus, string>> = { NEEDS_DETAILS: "Add gift details", NEEDS_CLARIFICATION: "Check my details" };

export const giftDetailsPath = (orderId: string) => `/dashboard/gifts/${encodeURIComponent(orderId)}`;
