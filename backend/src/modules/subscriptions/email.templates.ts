// The words of every email about a purchase. Pure: facts in, text out. The facts hold no address, no birth details and no payment
// ids, so none can end up in an email.
import { escapeHtml, oneLine } from "@/utils/inquiry.js";
import { APP_NAME } from "@/utils/mailer.js";
import type { EmailType } from "./email.queue.js";
import { formatRupees } from "./money.js";

export interface EmailFacts {
  orderId: string; orderNumber: string; name: string; offerTitle: string; amountPaise: number;
  subscription: { planName: string; startsAt: Date; endsAt: Date } | null;
  gifts: { title: string; quantity: number }[];
  /** How many printed Kundalis the customer confirmed, if the order has any. */
  kundalis: number | null;
  question: string | null;
  shipment: { courier: string | null; trackingNumber: string | null; trackingUrl: string | null } | null;
  /** `cancelled`: this refund ended a subscription. `extra`: the refunded payment was not the one that counted. */
  refund: { amountPaise: number; kind: "full" | "part" | "extra"; cancelled: boolean } | null;
}

interface Copy { subject: string; heading: string; body: string[]; quote?: string; rows?: [string, string][]; list?: { title: string; items: string[] }; link?: { label: string; url: string }; button: { label: string; path: string }; small?: string }

const day = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

function copyFor(type: EmailType, f: EmailFacts): Copy {
  const order = { label: "View your order", path: `/subscribe/orders/${encodeURIComponent(f.orderId)}` };
  const gifts = (label: string) => ({ label, path: `/dashboard/gifts/${encodeURIComponent(f.orderId)}` });
  const paid = `We have received your payment of ${formatRupees(f.amountPaise)} for ${f.offerTitle}.`;
  const tracking: Pick<Copy, "rows" | "link"> = {
    rows: [["Courier", f.shipment?.courier ?? ""], ["Tracking number", f.shipment?.trackingNumber ?? ""]],
    ...(f.shipment?.trackingUrl ? { link: { label: "Track the parcel on the courier's website", url: f.shipment.trackingUrl } } : {}),
  };
  switch (type) {
    case "SUBSCRIPTION_ACTIVE": return {
      subject: "Your purchase is confirmed", heading: "Thank you for your purchase",
      body: [paid, "Your subscription is active.", ...(f.gifts.length ? ["Your gifts come next. Please tell us where to send them and give us the details we need to prepare them."] : [])],
      rows: [["Amount paid", formatRupees(f.amountPaise)], ...(f.subscription ? [["Subscription", f.subscription.planName], ["Starts", day(f.subscription.startsAt)], ["Ends", day(f.subscription.endsAt)]] as [string, string][] : [])],
      ...(f.gifts.length ? { list: { title: "Your gifts", items: f.gifts.map((g) => `${g.quantity} × ${g.title}`) } } : {}),
      button: f.gifts.length ? gifts("Add your gift details") : order, small: "This email is your payment receipt. It is not a tax invoice.",
    };
    case "ACTIVATION_DELAYED": return {
      subject: "We have your payment, and are setting up your subscription", heading: "Your payment is safe",
      body: [paid, "Setting up your subscription is taking longer than usual. We are working on it and will email you when it is ready. Please do not pay again."], button: order,
    };
    case "PAYMENT_UNDER_REVIEW": return {
      subject: "We are checking your additional payment", heading: "Your additional payment is under review",
      body: [paid, "You have already bought this offer as many times as it allows, so nothing was added for this payment. Our team is checking it. Please do not pay again."], button: order,
    };
    case "GIFT_REMINDER": return f.question
      ? { subject: "We still need your answer about your gifts", heading: "We still need your answer", body: ["We asked you to check something in your gift details. We can start preparing your gifts once you have confirmed them again."], quote: f.question, button: gifts("Check your gift details") }
      : { subject: "Your gifts are waiting for your details", heading: "Tell us where to send your gifts", body: [`We cannot prepare the gifts from ${f.offerTitle} yet, because your details are not confirmed.`, "Anything you have already entered is saved."], button: gifts("Complete your gift details") };
    case "DETAILS_RECEIVED": return {
      subject: "We have your gift details", heading: "Thank you, we have your details",
      body: ["Our team will check them and then prepare your parcel. We will email you when it is on its way.", "You can still change your details until we start preparing your gifts."],
      ...(f.kundalis === null ? {} : { rows: [["Printed Kundalis", String(f.kundalis)]] }), button: gifts("View your gift details"),
    };
    case "DETAILS_QUESTION": return {
      subject: "Please check your gift details", heading: "We have a question about your gift details",
      body: ["Please open your gift details, correct what is needed and confirm them again. We will wait for you before we continue."], ...(f.question ? { quote: f.question } : {}), button: gifts("Check your gift details"),
    };
    case "PARCEL_SENT": return { subject: "Your gifts are on their way", heading: "Your gifts are on their way", body: ["We have handed your parcel to the courier."], ...tracking, button: gifts("View your gifts") };
    case "TRACKING_CHANGED": return { subject: "New tracking details for your gifts", heading: "Your tracking details have changed", body: ["Please use these details from now on. The ones we sent you before were not correct."], ...tracking, button: gifts("View your gifts") };
    case "PARCEL_DELIVERED": return { subject: "Your gifts were delivered", heading: "Your gifts were delivered", body: ["The parcel is marked as delivered. We hope you enjoy your gifts.", "If you did not receive it, please contact us."], button: gifts("View your gifts") };
    case "PARCEL_PROBLEM": return { subject: "There is a delay with your gifts", heading: "There is a delay with your parcel", body: ["The delivery did not go as planned. We are looking into it and will contact you."], ...tracking, button: gifts("View your gifts") };
    case "PARCEL_RETURNED": return { subject: "Your gifts came back to us", heading: "Your parcel came back to us", body: ["It could not be delivered. We will contact you about what happens next."], button: gifts("View your gifts") };
    case "REFUND": {
      const r = f.refund!;
      const amount = formatRupees(r.amountPaise);
      return {
        subject: `Your refund of ${amount}`, heading: "We have made a refund",
        body: [
          r.kind === "extra" ? `We have refunded ${amount}, an extra payment for this order. This does not change your purchase.` : r.kind === "part" ? `We have refunded ${amount} of the ${formatRupees(f.amountPaise)} you paid for ${f.offerTitle}.` : `We have refunded ${amount}, the full amount you paid for ${f.offerTitle}.`,
          ...(r.cancelled ? [f.gifts.length ? "Your subscription is cancelled and the gifts will not be sent." : "Your subscription is cancelled."] : []),
          "The money goes back to the account or card you paid with. How soon you see it depends on your bank.",
        ],
        rows: [["Refunded", amount]], button: order,
      };
    }
  }
}

const FONT = "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif";
const p = (style: string, inner: string) => `<tr><td style="font-family: ${FONT}; ${style}">${inner}</td></tr>`;

/** `base` is the public address of the website, without a slash at the end. */
export function renderEmail(type: EmailType, f: EmailFacts, base: string): { subject: string; html: string; text: string } {
  const c = copyFor(type, f);
  const e = escapeHtml;
  const rows: [string, string][] = [["Order", f.orderNumber], ...(c.rows ?? []).filter(([, v]) => v)];
  const url = base + c.button.path;
  const contact = `${base}/contact`;
  const why = `You receive this email because you bought an offer from ${APP_NAME}.`;
  const subject = oneLine(`${c.subject} (${f.orderNumber})`);

  const text = [
    `Hello ${oneLine(f.name)},`, ...c.body, ...(c.quote ? [`Our question:\n${c.quote}`] : []),
    rows.map(([k, v]) => `${k}: ${v}`).join("\n"), ...(c.list ? [`${c.list.title}:\n${c.list.items.map((i) => `- ${i}`).join("\n")}`] : []),
    ...(c.link ? [`${c.link.label}:\n${c.link.url}`] : []), `${c.button.label}:\n${url}`, ...(c.small ? [c.small] : []), `Need help? ${contact}`, why,
  ].join("\n\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${e(subject)}</title></head>
<body style="margin: 0; padding: 0; background-color: #f6f3ef;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f6f3ef;"><tr><td align="center" style="padding: 32px 16px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width: 100%; max-width: 600px; background-color: #ffffff; border: 1px solid #e8e3dc; border-radius: 12px;">
<tr><td align="center" style="padding: 28px 24px 20px; border-bottom: 1px solid #e8e3dc;"><img src="${e(base)}/bhagya-logo.png" alt="${e(APP_NAME)}" height="36" style="height: 36px; width: auto; border: 0;" /></td></tr>
<tr><td style="padding: 32px 24px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout: fixed; word-wrap: break-word; overflow-wrap: anywhere;">
${p("font-size: 22px; font-weight: 700; line-height: 1.3; color: #1f1b16; padding-bottom: 16px;", `<h1 style="margin: 0; font-size: 22px; line-height: 1.3;">${e(c.heading)}</h1>`)}
${[`Hello ${f.name},`, ...c.body].map((t) => p("font-size: 16px; line-height: 1.6; color: #3d362f; padding-bottom: 12px;", e(t))).join("\n")}
${c.quote ? p("font-size: 16px; line-height: 1.6; color: #1f1b16; background-color: #f6f3ef; border-radius: 8px; padding: 14px 16px; white-space: pre-line;", e(c.quote)) : ""}
<tr><td style="padding: 12px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top: 1px solid #e8e3dc;">
${rows.map(([k, v]) => `<tr><td width="40%" valign="top" style="font-family: ${FONT}; font-size: 14px; line-height: 1.5; color: #6b6259; padding: 8px 12px 8px 0; border-bottom: 1px solid #e8e3dc;">${e(k)}</td><td valign="top" style="font-family: ${FONT}; font-size: 14px; line-height: 1.5; color: #1f1b16; padding: 8px 0; border-bottom: 1px solid #e8e3dc;">${e(v)}</td></tr>`).join("\n")}
</table></td></tr>
${c.list ? p("font-size: 16px; line-height: 1.6; color: #3d362f; padding: 4px 0 12px;", `<strong>${e(c.list.title)}</strong><br />${c.list.items.map(e).join("<br />")}`) : ""}
${c.link ? p("font-size: 16px; line-height: 1.6; padding-bottom: 12px;", `<a href="${e(c.link.url)}" style="color: #803003;">${e(c.link.label)}</a>`) : ""}
<tr><td style="padding: 12px 0 16px;"><a href="${e(url)}" style="display: inline-block; background-color: #803003; color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-family: ${FONT}; font-weight: 600; font-size: 16px;">${e(c.button.label)}</a></td></tr>
${p("font-size: 13px; line-height: 1.6; color: #6b6259;", `If the button does not work, open this link: ${e(url)}`)}
${c.small ? p("font-size: 13px; line-height: 1.6; color: #6b6259; padding-top: 12px;", e(c.small)) : ""}
</table></td></tr>
<tr><td style="border-top: 1px solid #e8e3dc; padding: 20px 24px; font-family: ${FONT}; font-size: 13px; line-height: 1.6; color: #6b6259;">Need help? <a href="${e(contact)}" style="color: #803003;">Contact us</a>.<br />${e(why)}</td></tr>
</table></td></tr></table>
</body>
</html>`;
  return { subject, html, text };
}
