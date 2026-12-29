# Decisions

The owner approved the design on 2026-12-28 with the conditions below. Where a condition changed an earlier default, only
the final rule is shown.

## Made by the owner

| # | Decision |
|---|---|
| O1 | A purchase activates a **minimal shared plan**: a plan table (admin sets the duration) and a subscription record with start and end dates. The other developer can extend it. |
| O2 | The offer price is the full amount the customer pays. One total, no PIN code before payment. |
| O3 | **One parcel once confirmed.** All four gifts are physical and ship together. The customer confirms the final Kundali count and can change details until packing starts. |
| O4 | Payments **extend `payment_orders`** with a new purpose. Small, tested edits to live payment code are accepted. |
| O5 | No claim that a subscription unlocks premium tools until access rules exist and are verified. |
| O6 | No customer-facing promise of delivery to every PIN code until courier serviceability is verified. Delivery wording comes only from the admin's own shipping text. |
| O7 | Scheduling a future version never removes the version that is live now. |
| O8 | Duplicate captured payments: keep both records, allocate one package, flag the other, tell the customer it is under review, a person resolves it. Never store an invented Razorpay order id. |
| O9 | Only a **completed** full refund of the activating payment, before dispatch, ends the subscription and cancels the parcel. Everything else about refunds is reviewed by a person. |
| O10 | The wallet recharge recovery defect is fixed separately, on its own branch, with a read-only report for past orders. No past balance is changed without explicit approval. |
| O11 | The worker must let the Neon database go idle. |
| O12 | `main` brought a second promo offers system. **Ours is the only one.** Its API, admin pages and Prisma models are removed; its two tables are dropped by a migration that refuses if they hold data. |
| O13 | The ad from `main` appears as the **pop-up only**. The wide banner stays in the code, on no page. |
| O14 | The ad's headline is the design's fixed wording, "Subscribe & Get N FREE Gifts"; N counts the kinds of gift in the live offer. "FREE" is an advertising claim and belongs in the terms review before launch. |
| O15 | A plan's **name is optional**: left empty, it is stored as "MyBhagya subscription". Its length in days stays required, because it sets the end date. The ads do not show the length for now; the checkout page does. |

## Rules in force

| # | Question | Rule |
|---|---|---|
| D1 | Buying again | Limit per customer per offer, default 1, set by the admin. Purchases are counted against the **offer id**, so a new price, gift list or version never resets the count |
| D1b | Buying while a subscription is active | No stacking, no extension. The existing subscription is not touched. The new purchase gets its own record that starts when its payment is confirmed. Checkout shows those dates, and the existing end date, before payment. **Owner confirmed on 2026-12-29:** the purchase is allowed, not blocked |
| D2 | When packing starts | When an admin presses **Start preparing**. After that the customer contacts support. An admin can reopen the details; this is audited |
| D3 | Can the subscriber be one of the five? | Yes, relationship "Self" |
| D4 | Unknown birth time | Allowed with an explicit tick, shown to the team as "Time unknown" |
| D5 | Claim deadline | None. Reminders at 24 hours, 3 days and 7 days, then stop. Intervals live in one setting and change without a migration |
| D6 | Unpaid order validity | 30 minutes. This limits opening or reopening checkout. It is **not** evidence that Razorpay can no longer take a payment |
| D7 | Refunds | Issued by a person in the Razorpay Dashboard; we record and reconcile them. See O9 |
| D8 | Gender | Not collected unless the Kundali team asks for it |
| D9 | Delivery address | Country fixed to India, 6-digit PIN |
| D10 | Receipt | The confirmation email is a payment receipt, not a tax invoice |
| D11 | Who can do what | SUPERADMIN does everything, as today. No role changes |
| D12 | Languages | English only for the new screens and emails |
| D13 | Two orders both paid, over the limit | The first to be finalized activates, the second is flagged. Checked again during finalization, not only when the order is created |

## Implementation calls (Claude's; correct any of them)

| # | Call | Why |
|---|---|---|
| I1 | The purchase limit is part of the versioned offer content, like the price, but purchases are counted per offer id | It gets the same preview, publish, history and audit as the price |
| I2 | The version with the latest start time governs. When it ends, the offer ends; an older version does not come back | An old price returning on its own would surprise people. The publish screen says this |
| I3 | One scheduled version at a time. An immediate publish is allowed while one is scheduled; the schedule still applies later, and the publish screen says so | Allows an urgent price fix without losing the schedule |
| I4 | Plan name and duration are copied into the version when it is published | Editing a plan must not silently change a live offer |
| I5 | At most one gift per offer can need family birth details | Otherwise "how many family members?" has two answers |
| I6 | Price range ₹1 to ₹1,00,000 | ₹1 is Razorpay's documented minimum; the ceiling guards against typing errors |
| I7 | A small "New plan" form (name, days) sits inside the offer editor until the Subscription Plans screen exists | An offer needs a plan, and that screen belongs to the other developer |
| I8 | A purchase refunded in full no longer counts towards the purchase limit | The customer ended up with nothing, so they may buy again |
| I9 | A second payment on one order never blocks or delays the purchase itself. It is kept, flagged for the team, and the customer is told it is being checked | The first payment is good; only the extra one needs a decision |
| I10 | A payment with the wrong amount, currency or order is flagged and never activates anything. Only a person can clear that flag | It is money we cannot place |
| I11 | A subscription starts when its payment is recorded and lasts exactly the agreed number of days | Simple, and the same as checkout says |
| I12 | A full refund cancels the subscription and parcel by itself only while nothing has been sent. A parcel marked shipped, delivered, returned or in exception is left to the team | A refund alone does not say what should happen to goods already on their way |
| I13 | After confirming, the customer can still press Change details until preparation starts, and then has to confirm again | They may change anything until Start preparing, but the team must never prepare something nobody confirmed |
| I14 | Delivery and billing addresses are in India. The form makes no promise about any PIN code | Phone numbers and couriers are Indian for now; serviceability is still a launch blocker |
| I15 | One **Close this flag** action for every kind of flag, with a required note. The same fact stays quiet afterwards; a new one raises the flag again | The plan had it only for duplicate payments, but a partial refund or a dispute also has to be settled by a person before the parcel can leave |
| I16 | A parcel cannot be sent while a refund is in progress, or while a partial refund or a dispute is still flagged | Money and goods must not both leave |
| I17 | When details are opened again after preparation started, gifts made from birth details count as not prepared | They may have been made from the wrong details |
| I18 | Asking the customer a question drops their earlier confirmation | They must confirm what is really stored, including the permission for family details |
| I19 | A returned parcel goes back to ready to send. To change its address, open the details again from there | One way to correct an address, always confirmed by the customer |
| I20 | The address export covers one stage at a time and never birth details | A courier needs addresses only |
| I21 | Opening an order is recorded once an hour for each admin | Every reload would bury the entries that matter |
| I22 | Emails go out only with `SUBSCRIPTION_EMAILS_ENABLED=true`, a configured Resend and an https `FRONTEND_URL`. Otherwise they wait | Several developers use one database. A laptop must never write to customers or send them links to localhost |
| I23 | Every email is checked against the order just before it is sent | An email that waited may no longer be true |
| I24 | If a try may have arrived and 22 hours have passed, we stop and ask a person | Resend forgets a repeated key after 24 hours, so a later repeat could be a second email |
| I25 | "Sent" means that Resend accepted the email. We do not hear about bounces | That needs a Resend webhook, which nobody has asked for yet |
| I26 | The team's question is part of the email. The form tells them to leave out birth details and addresses | The brief wants the required correction in the email, and no private details |
| I27 | A corrected tracking number is emailed while the parcel is on its way | The customer would otherwise keep the wrong one |
| I28 | A second payment for the same order is shown on the order page but not emailed. Its refund is | The brief lists no email for it |

## Launch blockers (owner)

1. Offer and subscription terms.
2. Privacy Policy and Terms pages. The footer links to both, and neither exists.
3. Shipping and delivery serviceability.
4. Refund and cancellation policy.
5. How long to keep personal and family birth details. Nothing is deleted automatically until this is set.
6. GST receipt or invoice requirements.

No legal, tax or refund wording is invented in code. The terms and shipping fields are typed by the admin.
