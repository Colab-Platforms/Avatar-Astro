# MyBhagya — Premium Subscription Offer Implementation

> Master prompt for Claude Code, Codex or another coding agent. Execute incrementally from Phase 0 through Phase 8. This is the complete implementation brief; no separate prompts are required for later phases.

## 1. Role and objective

Act as a senior full-stack product engineer, software architect, payment integration specialist and QA engineer working in the existing MyBhagya website repository.

Implement an admin-priced promotional subscription purchase (initial launch price ₹499), secure payment confirmation, subscription activation, post-payment gift details collection, manual physical gift fulfilment, admin integration and email notifications.

Reuse the current technology stack, authentication, user profiles, database, Razorpay integration, subscription architecture, email services, design system and background processing infrastructure. Do not rebuild the application or replace working systems.

### Current offer

| Gift | Quantity | Fulfilment |
|---|---:|---|
| Digital Jap Meter device | 1 | Physical delivery |
| Horoscope Bracelet | 1 | Physical delivery, personalized using subscriber's birth details |
| Free Kundali hard copies | Up to 5 | Admin/manual preparation, printing and physical delivery |
| Shri Yantra | 1 | Physical delivery |

The initial launch amount is **₹499** (49,900 paise), but it is only an example/initial value selected and published by an authorized admin. Implement a dedicated **Promotional Offers** management screen in the existing admin panel. Admin must be able to create, edit, preview, publish, schedule or disable an offer, including its price, physical gifts, quantities and linked subscription plan. The database-persisted published offer version is the sole commercial source of truth. Never hardcode ₹499 in checkout, banner, API defaults, Razorpay order creation or email templates; never require a code change, deploy or database migration for a new price. An unpublished/missing offer cannot be purchased. Do not auto-publish the initial offer on production.

**Important scope correction:** All four benefits are gifts in a physical fulfilment workflow. The five Kundalis are printed hard copies, not digital credits, wallet balances, vouchers, digital entitlements or automatically generated reports. Only collect family members' birth information and make it available to authorized admins, who will arrange the preparation and printing manually. Do not change or integrate with the existing credit, coin, wallet, paid Kundali checkout, Kundali generation or report-download systems. Do not invoke the Kundali engine from this new feature.

**Notifications are email-only for this phase.** Do not implement WhatsApp, WhatsApp templates, SMS or any new messaging channel. Leave existing unrelated functionality untouched.

## 2. Customer journey

1. An authorized admin configures and publishes an offer with its price and gifts; the promotional banner reads the published offer. Customer clicks Subscribe Now.
2. If not authenticated, customer logs in/registers with the existing authentication flow and automatically returns to checkout.
3. Customer confirms prefilled name, email and phone number and reviews the offer, terms, applicable charges and total.
4. Customer pays through existing Razorpay Checkout.
5. The backend verifies the captured payment using the frontend callback, webhook or reconciliation.
6. The subscription is activated and a gift fulfilment order is created exactly once.
7. The customer receives a confirmation email and sees a post-payment page with a link to complete gift details.
8. The customer provides their birth details for the Horoscope Bracelet, up to five family members' birth details for the printed Kundalis, and shipping/billing information.
9. The customer can save partially completed information and return later from My Account.
10. Authorized admin personnel review submitted details, prepare the four gift types, print the requested Kundali copies, pack the order and record dispatch/tracking/delivery status.
11. Email notifications provide confirmation, incomplete-form reminders and shipment updates.

**Business principle:** Keep payment fast. Collect detailed gift data after payment. Do not force the customer to fill out five family profiles before purchasing.

## 3. Use installed skills appropriately

The repository has agent skills under `.agents/skills/`. Discover the installed skills and read their actual `SKILL.md` files before invoking them.

- `using-superpowers`: follow its workflow and select relevant skills.
- `brainstorming`: architecture, business flow, design and edge cases.
- `grill-me`: batch important unresolved business questions.
- `frontend-design`, `design-taste-frontend`, `ui-ux-pro-max`: lightweight checkout and post-payment forms matching MyBhagya.
- `vercel-react-best-practices`: where applicable to the project's actual frontend stack.
- `web-design-guidelines`: accessibility, usability and interface review.
- `fix-layout-shift`: stable loading and form states.
- `break-ui`: test adverse conditions and unexpected UI states.
- `handoff`: integration contract and branch coordination.

Do not invoke skills merely because they exist. Three.js, elaborate animations, Swift and unrelated skills are not necessary.

Follow repository instructions, including AGENTS.md and any project-specific conventions. Where suitable testing or planning skills are available, use them in accordance with their instructions.

## 4. Autonomous phased implementation

Do not implement all changes in a single uncontrolled operation. Begin with a read-only audit, then create a plan and execute one independently testable phase at a time.

Create persistent documentation using the repository's existing documentation convention, or the following suggested paths:

- `docs/mybhagya-subscription/IMPLEMENTATION_PLAN.md`
- `docs/mybhagya-subscription/IMPLEMENTATION_PROGRESS.md`
- `docs/mybhagya-subscription/ARCHITECTURE.md`
- `docs/mybhagya-subscription/API_CONTRACT.md`
- `docs/mybhagya-subscription/DECISIONS.md`
- `docs/mybhagya-subscription/TEST_MATRIX.md`
- `docs/mybhagya-subscription/HANDOFF.md`

Include the complete approved scope and exclusions in these documents so the implementation survives context compaction or new coding sessions.

For each phase:

1. Read the existing plan, decisions and progress.
2. Scope the affected files, contracts, migrations and dependencies.
3. Record acceptance criteria and tests before implementation.
4. Implement only the current phase.
5. Run appropriate unit/integration tests, type checks, lint and build.
6. Fix any new failures; distinguish baseline failures from regressions.
7. Review security, concurrency, performance and unrelated feature regressions.
8. Update progress, decisions, test results, modified files and outstanding integration requirements.
9. Mark a phase complete only when its acceptance criteria are actually verified. Clearly mark tests blocked by missing environments or credentials.
10. Continue automatically to the next phase when no genuine blocker exists and applicable skill approval gates have been satisfied.

Do not require a new prompt for each phase.

Pause only for necessary scoped decisions, explicit approval gates required by the selected skills, incompatible branch contracts, destructive operations, production access, or a security-sensitive issue that cannot be safely resolved. Batch related questions. Do not guess policies that affect money, eligibility, shipping or delivery obligations.

Before a context reset, document the next exact action, pending work and any constraints. On a resumed session, read these documents and continue without repeating completed work.

Do not deploy, publish a live offer, send real emails, alter live Razorpay settings, merge branches, push remote changes or execute destructive migrations without explicit authorization.

## 5. Parallel developer coordination and branch ownership

Another developer is working on the final promotional banner and core subscription configuration/admin panel on a separate branch. My assignment now explicitly includes the dedicated **Promotional Offers** admin module, in addition to backend connectivity and end-to-end purchase/fulfilment. The two admin areas must be complementary, not duplicate systems.

Recommended information architecture (adapt labels and routes to existing admin navigation):

- Subscription Management (existing/shared navigation group)
  - Subscription Plans — other developer; maintains plan identity, access and underlying subscription rules.
  - Promotional Offers — this branch; maintains campaign-specific checkout price, linked plan, gift list/quantities, availability, applicable commercial terms and publishing.
  - Subscription Orders / Gift Fulfilment — this branch provides order APIs and the dedicated operational UI where it does not already exist; integrate into existing equivalent views if available.

Keep Promotion Offers separate from base plan pricing and banner design. A promotion may reference a plan, but its published checkout price is explicit and authoritative for this purchase path. Editing a promotional price must never modify the base plan price for unrelated purchases. If the other branch already implements an equivalent promotional-offer editor, extend/reuse it instead of constructing a second editor or data model. Agree the ownership and navigation integration before shared-file changes.

### My branch owns

- Existing Razorpay integration extension and reliable payment recovery.
- Offer read/checkout interface and temporary banner.
- Dedicated Promotional Offers admin UI, authenticated configuration APIs, offer validation, versioning, publishing and audit history.
- Dedicated subscription order and physical gift fulfilment UI/API, reusing equivalent admin views where they already exist.
- Customer checkout and post-payment gift details form.
- Integration with the shared subscription activation service.
- Gift fulfilment data and admin order APIs.
- Email notifications and related event processing.
- Testing, documentation and handover.

### Other developer owns

- Final banner artwork, design, placement and its configuration UI.
- Core subscription plan configuration and management admin UI, including the plan referenced by a promotional offer (not a competing promotional checkout price editor).
- Integration of approved shared admin contracts as coordinated.

### Rules

- Inspect current Git branch, working tree, repository instructions and any accessible agreed integration contracts first.
- Preserve unrelated modifications. Do not overwrite another developer's files or history.
- Do not switch branches, reset, stash someone else's work, force-push or merge without permission.
- Use short, focused changes and track shared files/migrations that may conflict.
- Do not create a competing subscription configuration or authorization system.
- Do not duplicate core plan configuration or redesign the final banner. Build the scoped Promotional Offers editor and order/fulfilment views; reuse equivalent existing components. Coordinate one shared navigation group and avoid conflicting route/schema changes.
- Coordinate database migration ordering, API naming, types and admin permissions.
- Where other branch code is unavailable, document the missing dependency and implement a narrow adapter or isolated test fixture. Do not claim final integration has been verified.
- Keep the temporary banner isolated, feature-flagged and replaceable with the final component.
- Expose a reusable checkout trigger, conceptually `startSubscriptionCheckout(offerId)`, with a documented contract.

## Phase 0 — Codebase audit and architecture

Perform a comprehensive read-only audit before feature implementation.

### Inspect frontend

Application structure, routes, homepage, existing design system, login/register flow, authentication state, user profiles and My Account, Razorpay checkout, payment success/error UI, customer form utilities, data fetching, state management and responsive conventions.

### Inspect backend and infrastructure

Framework, database and migrations, authentication middleware, user/admin/superadmin roles, subscription configuration and activation services, payment/order schema, Razorpay client and existing signature verification, webhook endpoints and raw body parsing, payment capture/refund behavior, workers/queues/schedulers, email provider and templates, logging, environment configuration, existing testing and deployment practices.

Identify which existing services can be reused and which require a minimal extension. Do not change existing subscription, payment, wallet/coin, credit or Kundali flows outside this feature.

### Resolve business rules

Determine from existing code/configuration or ask the owner as needed:

- Subscription duration, activation date and whether repeat purchases are permitted.
- Whether the admin-selected offer price includes delivery, applicable regions/PIN codes and any tax or shipping charges.
- Existing admin role permissions for offer editing/publishing, and shared plan/promotion contract.
- Checkout quote validity and behavior upon offer changes/expiry, based on the safe defaults specified in Phase 1; confirm any exceptions.
- Gift claim deadline, if any.
- Whether customers must submit all five family members at once or may submit fewer and finalize later.
- Whether the subscriber can count as one of the five printed Kundalis.
- Whether the physical package waits for the requested Kundalis or can ship separately if agreed.
- Whether a customer may add missing family members after submission/dispatch, and how any extra shipment is handled.
- Date/time/place of birth requirements, including unknown birth time policy.
- Shipping address change cutoff and fulfilment turnaround.
- Refund, cancellation and return policy, including after gift preparation/dispatch.
- Billing, receipt/invoice and email requirements.
- Consent and retention rules for family birth information.

Suggested UX: allow the customer to add family members one by one and save drafts. Do not require all five before payment. For fulfilment, ask the customer to confirm the final requested count or confirm later; do not silently treat missing family details as forfeiture. Finalize the exact packaging/cutoff policy with the owner.

Treat the promotional offer as a one-time checkout unless existing agreed subscription rules explicitly require recurring payment. Do not create an auto-renewal mandate by default.

Document architecture, API contracts, state transitions, dependencies and assumptions.

**Gate:** Approved or sufficiently resolved scope, clear integration boundaries, suitable data/payment strategy, implementation plan and test matrix.

## Phase 1 — Offer configuration and database foundation

Reuse existing subscription configuration models wherever possible. Align with the other developer's schema and contracts. Implement the offer administration module in this phase before building the customer checkout, so the initial price can genuinely be configured through the admin UI rather than a development-only hardcoded value.

### Offer configuration

Support stable offer ID, public identifier, linked subscription plan ID, name/description, explicit promotional selling price in integer paise, currency (INR for the current integration), validity/availability, approved subscription duration or plan reference, version, terms, shipping policy, lifecycle state, gifts, creator/updater, publish timestamps and audit references. Use the linked plan for subscription access; never allow a promotional edit to accidentally modify core plan pricing. Resolve any overlapping duration/access fields against a single agreed source and snapshot the purchased entitlement terms.

Each gift should support stable ID/code, title, description, image reference, quantity, display order, active status and supported requirement type. Use validated requirement types rather than arbitrary executable configuration.

Example initial configuration:

| Gift code (illustrative) | Type | Qty | Required data |
|---|---|---:|---|
| jap_meter | Physical | 1 | Shipping |
| horoscope_bracelet | Personalized physical | 1 | Subscriber birth details, shipping |
| printed_kundali | Personalized physical | 5 maximum | Family birth details for each requested copy, shipping |
| shri_yantra | Physical | 1 | Shipping |

Allow price changes, additional gifts, removal of gifts and quantity changes without hardcoding four UI cards. Unknown future gift requirement types must be safely rejected or handled through an explicitly supported adapter.

### 1.1 Dedicated Promotional Offers admin section — required UI, not API-only

Implement an actual admin screen within the existing admin shell/navigation, using current design system, permissions, tables, forms and notification patterns. This is the single operator-facing control for the promotional selling amount. Suggested route: an equivalent of `/admin/subscriptions/offers`; inspect project conventions before final naming. Do not create a second admin app.

**Offer list**

- Name, linked plan, current published selling price (₹), gift item count, status, validity window, last updated and updated-by.
- Search, status filtering and pagination using existing conventions; actions for Create, Edit Draft, Preview, Publish, Disable and View History as permitted.
- Clearly distinguish unpublished draft edits from the current live published version.

**Create/Edit offer**

| Field | Rules |
|---|---|
| Offer title and public identifier | Required; stable ID; use existing slug conventions |
| Linked subscription plan | Select a valid existing plan; show applicable duration/access summary |
| Selling amount (INR) | Required, editable; initial desired amount ₹499, no hardcoded production fallback |
| Original/display price | Optional, only if legitimate and greater than selling amount; never used for payment |
| Gifts | Dynamic list; add/remove/reorder; name, positive integer quantity, supported physical/personalized type, optional image reference |
| Availability | Draft/published/scheduled/disabled; start/end where applicable, with clear IST display |
| Terms/shipping | Approved policy, shipping/tax handling, claim rules if applicable |
| Banner preview data | Read-only summary of price, gifts and dates using public contract; final artwork remains other developer's responsibility |

Use a currency input that accepts up to two decimal places. Parse decimal input exactly to integer paise on the server (₹499 = 49900; ₹699 = 69900; ₹499.50 = 49950). Reject missing, nonnumeric, negative or zero amounts for this paid offer, precision beyond two decimals, overflow and values outside Razorpay-supported limits. Validate optional comparison price and positive quantities. Do not use floating-point multiplication as the sole financial validation. Do not add a free checkout path without separate approval.

**Save, publish and audit**

- Saving a draft must not alter the public banner or live checkout amount.
- Publish atomically changes the active version after validation and a clear price/gift change confirmation. Creation and publication in production must be explicit, not automatic.
- Published versions are immutable; edits create a new draft/version. Retain old versions and purchase references.
- Show old/new values, who made/published the change, when, and optional reason. Never expose admin-only notes or audit data in the public API.
- Use existing role-based access control. Assign write/publish permissions according to existing admin/superadmin policy; fulfilment operators may read order data without gaining price-edit rights. Do not introduce a new role hierarchy.
- Prevent lost updates using version checks/optimistic concurrency; stale editor requests should fail safely and prompt refresh/review.
- Protect admin endpoints with server-side authentication, authorization, input validation, CSRF as appropriate and audit logging.
- Disable/archive instead of destructive deletion for any referenced offer. Retain financial and fulfilment history.
- Schedule/disable behavior must be enforced by the backend on public reads and new order creation, not only UI visibility.
- Configure the first ₹499 offer and the four current gifts through the admin form in development/test. Verify the form is usable without changing code, environment variables or Razorpay dashboard prices. If a seed is used, it must be an explicit dev/test-only draft, not a production fallback.

### 1.2 Single source of truth and pricing lifecycle

Public banner, checkout, payment intent, receipts, My Gifts and admin order detail must use the appropriate published version or immutable historical order snapshot. Do not store a second independent price in banner settings, environment variables, frontend constants or Razorpay-specific config.

- The public offer endpoint exposes stable offer ID, published version, valid availability, amountPaise/currency, approved display comparison price (if any), gifts and relevant terms. Cache only with appropriate expiry/invalidation on publish/disable; inactive or expired offers cannot create new orders.
- The banner developer consumes the same public read contract. The final banner CTA passes offer ID/version, never a client-authoritative amount. Ensure both banner and checkout update from the published data after admin changes.
- Checkout presents the complete server-calculated payable quote, including applicable charges. Client submits offer ID and acknowledged version/quote reference, not a trusted price.
- At order creation atomically verify the offer is still purchasable and the acknowledged version/quote matches. If price, gifted quantities, terms or availability changed, return a typed stale-offer response (e.g. HTTP 409), reload the new summary and ask the customer to confirm it before launching Razorpay. Never silently charge a higher price or substitute gifts.
- Persist the immutable purchase snapshot and exact payable amount before calling Razorpay. For the same valid payment attempt, frontend, callbacks, webhooks and reconciliation all validate against the stored amount and currency, never the latest published offer.
- Existing unexpired payable orders may continue at their accepted snapshot price within the approved quote/order expiry policy; do not mutate a previously created Razorpay order amount. Set a bounded validity policy and document it. Expired/unpayable attempts may require a new reviewed quote after reconciling provider status.
- Disabling or expiring an offer prevents new purchase creation and new checkout launches under the approved policy. It must never cause a valid already captured payment to be ignored or retroactively change paid gift obligations. Reconcile outstanding attempts, including late captured payments, and flag exceptions for authorized review/refund under the approved policy.
- Verify all prior unresolved payments before retrying or creating another order. Do not generate a replacement payable order merely because the admin changed the price.
- Example: publish ₹499, Customer A creates a verified order for 49900 paise, admin publishes ₹699. Customer B's fresh checkout uses 69900 paise. A's already accepted order and its gift snapshot remain at 49900 paise if still payable under the agreed policy; a captured A payment must always be recognized against its original amount. A customer who only viewed the old banner must confirm the new amount before proceeding.

### Order and fulfilment records

Adapt these logical entities to the existing database rather than creating duplicates:

- Subscription purchase order: internal order ID, user ID, offer ID/version, purchased offer snapshot, amount/currency, payment and activation states, timestamps, subscription reference.
- Payment attempt: linked order, provider order/payment IDs, state, verified amount/currency, timestamps, errors and refund information.
- Durable webhook event/inbox: provider event ID, verified event data needed for processing, processing state, attempts and timestamps.
- Gift fulfilment order: one post-payment physical fulfilment record per purchased package, customer/order ownership, status, shipping and billing snapshots, submission/dispatch timestamps and tracking.
- Gift items: references to the immutable purchased gift definitions, quantity, per-item preparation/fulfilment status and any supported personalization requirement.
- Subscriber birth details and family-member birth details associated with the gift fulfilment order. Reuse profile storage only when appropriate; preserve order-specific copies for fulfilment.
- Email outbox/delivery logs and audit history.

Store the purchased offer snapshot at checkout so later price, gift, quantity and terms changes cannot alter an old purchase.

Keep payment, subscription activation, gift details and fulfilment states separate. Support partial/draft form details, without affecting payment state.

Ensure ownership checks, foreign keys or equivalent integrity, unique provider payment IDs, unique fulfilment records per order, suitable indexes, transaction/locking strategy and audit timestamps. Use additive, backward-compatible migrations; do not reset the database.

**Explicit exclusion:** No new credit ledger, no wallet/coin writes, no Kundali credit allocation or redemption, no report generation database changes.

**Gate:** Validated migrations, real admin Promotional Offers UI and authorized configuration APIs, draft/publish/version history, dynamic test configuration, price-validation/exact paise conversion tests, stale-version protection, snapshot integrity, permissions and database tests. An admin can publish ₹499 then ₹699 without a redeploy, public offer reflects the new amount, and old purchase snapshots remain unchanged.

## Phase 2 — Temporary banner, authentication and minimal checkout

Create a minimal MyBhagya-styled temporary homepage banner listing the configured offer, price, gifts and Subscribe Now button. No final artwork or duplicated admin UI. Keep it isolated behind a development/integration flag where appropriate.

Read price and gifts from the backend published offer. No hardcoded ₹499 copy or baked-in numeric prices in banner artwork for a configurable offer. The replacement banner must render the amount/gift text dynamically and call the same checkout trigger with offer ID/version without altering payment logic. Hide or show a non-purchasable state if no offer is currently published; never fall back to a default price.

### Authentication

- Use existing login/register flow.
- Preserve intended offer and return action if user is logged out.
- Resume checkout after authentication.
- Fetch authoritative user contact information.
- Do not create a new authentication system.

### Checkout

Only show:

- Prefilled full name, email and mobile; let the user supply missing required contact information.
- Offer summary and quantities.
- Subscription validity and terms.
- Price, tax/shipping if applicable and total payable.
- Delivery PIN code only if needed to determine eligibility/total.
- Minimal billing inputs only where required before payment.

Avoid collecting subscriber/family birth details or full shipping address before payment unless an approved business requirement makes it necessary. Clearly tell customers they can complete gift details after payment.

Use existing form components, validation and loading/error patterns. Keep the layout responsive, accessible, lightweight and stable on slower mobile networks. Prevent duplicate clicks while a request is in progress and recover from network interruption.

**Gate:** Login continuation, dynamic offer data, missing contact validation, checkout summary, accessibility and duplicate-click prevention verified.

## Phase 3 — Razorpay integration, webhook security and slow-internet recovery

This is the critical payment phase. Reuse the existing Razorpay SDK/client, payment routes/services, credentials, capture configuration and webhook infrastructure where suitable.

Verify implementation against the current official documentation:

- https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/
- https://razorpay.com/docs/webhooks/
- https://razorpay.com/docs/webhooks/validate-test/
- https://razorpay.com/docs/webhooks/orders/
- https://razorpay.com/docs/api/orders/fetch-payments/

### 3.1 Create or resume a secure order

Authenticate and validate the offer on the server. Fetch server-side price and eligibility, calculate amount in paise, create a persistent internal order with immutable offer snapshot and create the linked Razorpay order. Store the provider order ID before returning checkout information.

Never trust frontend price, currency, gift quantity or user ID. Apply Phase 1 version/quote validation before creation; require explicit customer confirmation if published terms or total changed. Razorpay receives the exact server-calculated snapshot payable total in paise. Reuse an existing payable order where appropriate, and validate captured payments against its stored amount, even if admin edits/disables the offer. Protect requests against duplicate clicks and retries by using an idempotency key scoped appropriately to the customer/purchase intent.

Handle ambiguous provider creation timeouts: persist an internal creation intent and stable correlation/receipt reference, investigate whether the provider created an order, and avoid blindly creating additional payable orders. Do not assume the provider supports an idempotency feature without verifying it.

### 3.2 Frontend callback verification

On Razorpay success callback, send the payment/order/signature data to the server through the existing secured interface.

- Verify the checkout signature using the original stored Razorpay order ID and appropriate server secret/SDK.
- Verify the current user's ownership of the internal order.
- Verify the payment's association with the server-stored provider order.
- Check exact captured amount and currency against the purchased order.
- Confirm capture using trusted server-side Razorpay data.
- Call the common finalization service.

Do not trust callback success or frontend status as proof of capture. Invalid signatures must be rejected and logged securely. Later independent trusted webhook/API evidence may still establish the genuine payment state.

### 3.3 Razorpay webhook endpoint

Extend the existing endpoint if one exists; route this order type without breaking unrelated payment handlers. If none exists, implement a compatible public HTTPS endpoint protected by signature validation.

Support applicable events, including `payment.captured`, `order.paid`, `payment.failed`, `payment.authorized` when useful, and relevant supported refund events.

Mandatory:

- Validate `X-Razorpay-Signature` using the webhook secret and exact raw request body. Do not reserialize parsed JSON for signature comparison.
- Use the official SDK or timing-safe signature verification. The webhook secret is distinct in purpose from API credentials.
- Configure raw body parsing only as needed, without breaking other routes.
- Verify incoming events before accepting or processing them.
- Deduplicate by `x-razorpay-event-id`, with database uniqueness and retry-safe handling.
- Persist the verified event durably (or finish an equivalent durable atomic operation) before acknowledging with HTTP 2xx.
- Return a retryable non-2xx response if temporary storage failure prevents reliable acceptance. Reject invalid signatures.
- Process durable events asynchronously when suitable existing infrastructure is available, retry failed processing, and provide visibility into unresolved/dead-letter events.
- Do not acknowledge an event and discard its data before it is safely processed.
- Avoid logging secrets, payment credentials, unnecessary personal data or full raw payloads indiscriminately.
- Expect duplicated, delayed and out-of-order events.
- Do not let a delayed authorized/failed attempt downgrade an already captured payment. Multiple attempts can exist for an order.

Razorpay webhooks operate server-to-server: the customer does not have to remain online for a confirmed payment to be recorded. Do not assume delivery is infallible; operational outages, disabled webhooks and delayed events require reconciliation.

### 3.4 Common payment finalization service

Implement one centralized, idempotent service conceptually named `finalizeVerifiedSubscriptionPayment()`.

Trusted callers:
1. Frontend callback verification service.
2. Verified webhook processor.
3. Backend reconciliation worker.

Validate order purpose, provider IDs, captured amount, currency and payment status. Use database transactions and concurrency-safe locking/conditional writes. The same captured payment must not finalize multiple purchases. Concurrent or repeated delivery must not duplicate subscription activation, gift fulfilment records or email events.

Record confirmed payment durably. Activate the existing subscription and create exactly one gift fulfilment package using the purchased offer snapshot, either atomically if supported or via a durable, independently idempotent activation job. Track payment success separately from activation success so a transient activation problem never incorrectly marks payment failed.

If the Phase 4 activation service is not yet implemented, define and test the interface or durable job; keep activation pending until actually completed. Never pretend activation succeeded.

No family birth details are required to activate the subscription or create the gift order.

### 3.5 Poor internet and interruption scenarios

Support and test:

- Customer successfully pays, then loses internet or switches off their phone.
- UPI app completes payment but the browser reloads or closes.
- No frontend callback arrives.
- Verification API times out.
- Webhook arrives first or later, is duplicated or is missed.
- Backend/database is temporarily unavailable or server restarts.
- Payment is authorized but not captured.
- Checkout is dismissed without confirmed status.
- Customer returns via My Account or another device.
- Customer tries to pay again while prior payment may already have succeeded.

Never convert a network timeout or checkout dismissal into a confirmed payment failure.

### 3.6 Payment status UI and recovery

Use backend-authoritative states for awaiting payment, initiated, verification pending, captured, failed attempt, unresolved, activation pending, active and refund states as applicable.

Suggested unresolved payment message:

> We're verifying your payment. If the amount has been deducted, please do not pay again. Your subscription will be activated automatically once we confirm your payment.

Provide internal order reference, Check Payment Status action, bounded automatic status refresh, and a way to resume pending orders from My Account. Validate ownership for every status API.

Poll backend status with sensible backoff and caps. Pause when offline/hidden, resume on reconnection/focus as appropriate, stop when resolved. Rate-limit manual/provider refreshes. Do not query Razorpay from the frontend or continuously fetch all orders.

Do not display a final success state until the backend confirms the payment; distinguish payment captured with activation pending.

### 3.7 Persistent reconciliation

Reuse existing durable worker/queue/scheduler infrastructure. If absent, propose the minimal reliable persistent approach before introducing dependencies.

- Select indexed unresolved subscription orders in bounded batches.
- Fetch Razorpay order/payments through authenticated server SDK/API.
- Detect genuine captured payments even when callback and webhook were missed.
- Use the same common finalization service.
- Retry transient errors with backoff/jitter, concurrency controls and provider rate limits.
- Survive server restarts and recover partially processed work.
- Stop resolved processing; time-bound automatic attempts and flag aged/ambiguous records for operator review.
- Track worker health, stale orders and webhook failures. Alert appropriate operators using existing monitoring.
- Reconcile late payment evidence even when an order is locally expired/abandoned; do not silently ignore captured money.

Do not implement an uncontrolled in-memory interval that scans the entire database.

### 3.8 Retry and refund safeguards

Before retrying a purchase, check/reconcile unresolved prior payment. Resume an eligible existing order where supported; prevent creating another payable order when the earlier outcome is uncertain.

If two independent captured payments are detected for one intended purchase, record both and flag for review; do not silently discard payments or issue unauthorized refunds. Prevent unintended duplicate subscriptions/gift packages. Use approved refund/cancellation policy and existing refund service. Handle partial/full refund state and late refund events without deleting historical records.

### 3.9 Operational configuration

Document test/live separation, webhook URL, subscribed events, secret configuration, raw-body requirements, capture settings, verified SDK behavior, provider retry limits, event processor/reconciliation schedule, incident recovery and manual review instructions.

Keep production secrets out of code, logs and documentation. Changes in the Razorpay Dashboard are manual or approval-gated. Use test mode and test data for development.

**Gate:** Verified test-mode payment flow, raw body signature verification, deduplication, capture validation, callback/webhook race tests, lost-callback recovery, restart recovery, failure/retry tests and no regression to existing payment routes.

## Phase 4 — Subscription activation and My Gifts dashboard

Integrate with the existing subscription system or shared agreed adapter. Do not implement another authorization system.

After verified captured payment:

1. Activate the purchased subscription with the approved validity.
2. Create a physical gift fulfilment record and gift items from the purchased offer snapshot exactly once.
3. Queue payment/activation confirmation email events.
4. Show My Gifts in My Account and allow the customer to complete details.
5. Retry temporarily failed activation or package initialization using durable idempotent processing.

Build a simple post-payment success screen and a persistent My Gifts dashboard.

Show purchased offer, payment/subscription state, actual purchased gift quantities, form completion status, requested printed Kundali count (e.g. 2 of 5 family profiles supplied), physical preparation/dispatch/delivery state, tracking and actions to complete or resume required information.

Do not present remaining Kundalis as credits, wallet balance, redeemable digital items or downloadable reports. The count reflects family profiles supplied and printed copies requested, not a financial or digital entitlement ledger.

Render gift items from the purchase snapshot, not a hardcoded set of four cards. For supported requirement types, show actions that lead to the shared post-payment form. Use straightforward progress and customer-friendly status messages.

**Gate:** Confirmed payments activate subscription and initialize gifts reliably; customers can return later; repeated finalization produces no duplicate package.

## Phase 5 — Physical gift information collection and manual fulfilment data

All four gifts follow the same post-payment physical fulfilment workflow. Prefer a single structured form with save/resume and clear sections instead of four repetitive checkout flows.

Only an authenticated owner of a verified paid order can submit gift details. Automatically prefill data already available from the profile; avoid creating duplicates or silently overwriting the existing account.

### 5.1 Personal birth details for Horoscope Bracelet

Collect subscriber's full name, DOB, time of birth, place of birth and any explicitly required field already established by the business. Permit confirmed corrections without changing unrelated profile information automatically.

Use existing place/date/time inputs where suitable. Validate and preserve birth place and time information needed by the fulfilment team. Follow the approved unknown-time policy.

Store this information with the gift order. Show it in the admin order detail. Admin personnel will manually select/prepare the bracelet; do not invent automated gemstone selection or new astrology rules.

### 5.2 Printed Kundalis — family information only

Collect up to the purchased quantity of family profiles (initially five). Each individual form contains:

- Full name.
- Relationship to subscriber.
- Date of birth.
- Time of birth (with explicit unknown-time handling if approved).
- Place of birth.
- Gender only if required by the manual team's report process or approved requirement.

Use Add Family Member, Edit, Remove and Save Draft controls. Allow one profile at a time. Show the number of profiles supplied against the purchased maximum. Enforce the maximum on the backend as well as frontend; future configuration changes must not alter old orders' purchased limits.

Allow fewer than five profiles to be saved without blocking the customer after payment. Explicitly communicate that the number of valid submitted profiles determines the number of requested printed Kundalis, subject to the approved completion/submission policy. Ask the customer to confirm their requested count before finalizing. If they wish to supply missing details later, follow the agreed fulfilment cutoff or approved follow-up policy; never silently discard unused promised gifts.

Persist drafts and confirmed member snapshots linked to the paid gift order. Store one distinct record per selected family member. Validate complete data for each submitted profile, prevent accidental duplicates, and obtain appropriate confirmation that the customer may provide the family member's data.

Admin should see each profile separately in a clearly structured, print-friendly detail view or restricted export, including the requested count. Admin can manually mark preparation/printing/packing status per requested copy or batch, as appropriate to existing operations.

**Do not:**
- Modify existing Kundali generation, paid reports, credit, coin or wallet systems.
- Trigger report generation or create automatic PDFs.
- Create credit/redemption mechanisms or financial balance records.
- Route this flow to the existing paid Kundali checkout.
- Deduct anything from the customer's account.
- Represent a submitted profile as a finished report before the admin actually prepares it.

### 5.3 Shipping and billing for all four gifts

Collect the shipping address once for the package:

- Recipient name.
- Mobile.
- Address lines.
- Landmark (optional).
- PIN code.
- City.
- State.
- Country.

Use saved addresses if available, validate the approved delivery region and do not impose undisclosed extra charges after payment. If charges or serviceability were determined at checkout, enforce consistency with the approved policy.

Collect billing information where required, support Same as Shipping, and respect pre-payment billing requirements.

Persist an order-specific snapshot. Permit changes before the approved preparation/dispatch cutoff; lock confirmed dispatch details or use an audited support workflow for later changes.

### 5.4 Jap Meter and Shri Yantra

These gifts require only the shared shipping data unless the configuration explicitly defines additional supported requirements. Do not ask for redundant birth details or duplicate address forms for these items.

Display individual item quantity and operational status to admins. Do not build separate purchasing or redemption flows.

### 5.5 Form submission and physical package

Suggested form sections:
1. Subscriber/bracelet details.
2. Family profiles and printed Kundali quantity.
3. Shipping and billing.
4. Review and confirm details.

Allow saving partially completed sections and resuming securely from another device. Show which requirements are missing. A finalized submission should record time, exact data used for fulfilment and requested copy count.

Default design recommendation: combine Jap Meter, Horoscope Bracelet, requested printed Kundalis and Shri Yantra in one shipment after required details are confirmed. This packaging rule (and any policy for incomplete family profiles, split shipments or later additions) must be explicitly agreed during Phase 0 before implementation.

Do not block subscription activation for missing gift information. If additional gift items are added later, support their configured requirement type and quantity.

Separate form status (draft, submitted, needs clarification, verified) from fulfilment status (awaiting details, preparing, ready to dispatch, shipped, delivered, exception, returned/cancelled). Support manual item-level preparation status as necessary, with no artificial claim that printing is automated.

All forms should be accessible and responsive, validate both client- and server-side, show useful errors, preserve entered data on transient network failure, and avoid unnecessary sensitive browser storage.

**Gate:** Post-payment drafts and finalized submissions persist correctly; maximum five family profiles enforced for current purchased offer; no Kundali engine/credit changes; all four physical gifts can be prepared using the collected information; admin can see accurate requested copy counts.

## Phase 6 — Admin order and fulfilment UI and APIs

Keep operations separate from the Promotional Offers configuration screen implemented in Phase 1. Provide an actual dedicated subscription orders/gift fulfilment section inside the existing admin shell, reusing any equivalent views already present. Do not duplicate the other developer's core subscription plans panel. Coordinate the common navigation group, shared components and route ownership. Authorized operators can manage fulfilment without needing permission to change prices.

The Promotional Offers editor must remain the only place to set promotional selling prices. Show historical paid amounts in orders as read-only values from the immutable snapshot; never let an operator edit the amount due or change a paid order by editing the current offer.

### Order listing

Authorized users should see:

- Internal order ID, customer name/contact summary and purchase date.
- Purchased offer and amount paid.
- Payment and subscription activation status.
- Details completion state.
- Gift item summary and quantities.
- Number of submitted family profiles/requested printed Kundalis out of purchased maximum.
- Fulfilment state, tracking summary and last update.

Implement pagination, search, filters and sort using existing conventions. Do not return full addresses or birth data in bulk listings when unnecessary.

### Order detail

Show:
- Customer and purchased offer snapshot.
- Razorpay order/payment references, amount, attempts and verified status.
- Subscription activation and validity.
- Each physical gift and its quantity/preparation status.
- Subscriber birth information needed for bracelet personalization.
- Each submitted family profile, grouped separately, suitable for manual preparation of printed Kundalis.
- Requested and completed/printed copy count.
- Shipping/billing details.
- Customer submission timestamp and any clarification requests.
- Email delivery history and operational audit trail.

Do not expose family information to unauthorized users. Restrict access/export by existing role/permission policies. Preserve user, admin and superadmin roles.

### Admin fulfilment actions

- Review and verify submitted details.
- Request missing or corrected details.
- Mark physical gifts preparing/ready/packed.
- Record manual Kundali preparation/printing status.
- Record courier, tracking number and validated tracking URL.
- Mark shipment dispatched/delivered, record exceptions or returns.
- Add internal notes and audit all privileged changes.
- Export only authorized, necessary physical fulfilment data using existing secured mechanisms; protect against formula injection where CSV/spreadsheet export is supported.

Enforce valid state transitions and ownership/permissions server-side. Never allow arbitrary manual marking of payment captured, duplicate activation or unauthorized alteration of purchased quantities. Payment recovery is an audited operation using trusted provider evidence.

### API contract (illustrative operations; adapt actual route names)

- Admin list/create/read promotional offers and draft versions.
- Admin update draft (with expected revision), validate/preview, publish/schedule, disable/archive, view version/audit history.
- Admin list eligible linked subscription plans through existing plan APIs.
- Public get active published offer (including amountPaise/currency, offer version, gift list and availability).
- Get authoritative checkout quote; create/resume subscription order with acknowledged offer version/quote.
- Verify payment and get status.
- List customer's purchases.
- Retrieve gift order and configuration snapshot.
- Save draft/final subscriber and family birth details.
- Add/update/remove family member within a draft or approved edit window.
- Save shipping/billing.
- Submit confirmed gift details.
- Admin order list/detail.
- Admin verification and clarification request.
- Admin item/package fulfilment status and tracking update.
- Authorized fulfilment export.
- Email event history and authorized retry if supported.

Document exact route names, schemas, auth, ownership, pagination, validation, error codes, idempotency, state transitions, response examples and feature dependencies for the other developer.

**Gate:** Admin order/fulfilment screens and APIs pass authorization/validation tests; operators see immutable purchased price, all required details and manual hard-copy status. Promotional Offers screen remains separate, and no duplicate core-plan configuration exists.

## Phase 7 — Email-only notification workflow

Reuse the existing email provider, mail templates, queues/workers and delivery logs. Do not introduce another provider unless genuinely required and approved.

**No WhatsApp or SMS implementation in this feature.** Do not modify any existing unrelated messaging channels.

### Email events

| Event | Email content |
|---|---|
| Payment confirmed / subscription activated | Customer name, order reference, verified paid amount, actual activation status, purchased gifts and secure link to My Gifts |
| Activation delayed after confirmed payment | Accurate pending status and support/order reference, if operationally appropriate |
| Gift details incomplete | Reminder with secure link to resume the relevant form |
| Gift details submitted | Receipt of information and next steps |
| Admin requests clarification | Required correction or missing section, secure account link |
| Gift package dispatched | Order reference, courier, tracking number and link |
| Delivered | Delivery confirmation, when actual delivery status is recorded |
| Delivery exception | Relevant next steps/support link |
| Refund/cancellation | Actual verified status according to existing policy |

Combine payment confirmation and activation notification if activation completes promptly. If separate, clearly distinguish confirmed payment from activation pending. No automated Kundali generation/credit alerts; these are physical gifts.

Suggested incomplete details reminders: after 24 hours, 3 days and 7 days, configurable and only while required details remain incomplete and a claim is still eligible. Cancel obsolete reminders after completion, cancellation or refund as appropriate. Do not imply forfeiture unless the approved terms actually specify it.

### Reliability

Use durable email outbox or existing persistent messaging jobs. Create event records atomically with relevant business state transitions. Deduplicate using stable event/channel keys. Record attempt count, provider message ID, delivery/failure status and redacted error details. Retry transient failures with capped backoff; account for ambiguous provider outcomes and provider idempotency support.

Email failures must never reverse confirmed payments, subscription activation or gift submission. Support operational review/manual retry as appropriate.

Use secure authenticated account links; avoid including sensitive family birth data, full addresses or confidential payment information in message bodies and logs. Respect applicable communication consent and existing unsubscribe policies where relevant.

Use test mail recipients, mocks or staging mail capture; do not send real emails during development.

**Gate:** Email-only events trigger accurately, duplicates are controlled, retry behavior is tested, obsolete reminders are suppressed and existing messaging integrations remain unchanged.

## Phase 8 — Testing, security, performance and handover

### Checkout and purchase tests

Logged-in and logged-out checkout, login continuation, missing profile info, inactive/changed offer, configured gift list/quantity, amount in paise, shipping eligibility and disclosed total, double-click, browser refresh, pending-order resume, mobile accessibility and slow API responses.

### Admin pricing and published offer test matrix

- Authorized admin creates a draft with ₹499 and the four gifts using the UI; no public price changes until publish.
- Admin changes ₹499 to ₹699, previews and publishes; banner and new checkout show ₹699 without deployment or Razorpay dashboard changes.
- Exactly convert ₹499, ₹499.50 and ₹699 to 49900, 49950 and 69900 paise.
- Reject free/negative/invalid/out-of-range prices and more than two decimals; enforce permissions on direct API calls as well as UI.
- Verify promotional price edits never modify linked plan base price or another checkout flow.
- Draft saves, scheduled activation/expiry, disable and re-publish respect availability.
- Add/remove/reorder gifts and update quantity; prior purchase snapshots remain unchanged.
- Test stale admin editor concurrency, atomic publication, audit history, list filters and cache invalidation.
- Test stale banner and checkout when price changes concurrently; require re-confirmation and no silent higher charge.
- Verify old valid payment attempts, slow-internet callback, webhook and reconciliation confirm against original order snapshot even after price or gift changes/disable.
- Test new purchase after old unresolved attempt; prevent duplicate charges and respect approved quote expiry.
- Verify no active offer prevents new checkout; no fallback to ₹499.
- Verify admin configuration form, public banner, checkout, Razorpay amount, receipts and order detail agree; historical email/order values do not change when admin publishes a new price.

### Payment and webhook test matrix

Test at minimum:

1. Normal captured payment.
2. Confirmed failed payment attempt.
3. Authorized but uncaptured payment.
4. Checkout dismissal and ambiguous status.
5. Offline immediately after successful UPI payment.
6. Lost callback or callback verification timeout.
7. Webhook first and callback first.
8. Concurrent callback and webhook.
9. Duplicate event IDs and multiple event types for same payment.
10. Out-of-order events.
11. Invalid checkout/webhook signatures and altered raw body.
12. Incorrect amount, currency, order association or user ownership.
13. Temporary webhook endpoint/database outage.
14. Durable event processing failure and recovery.
15. Server restart with pending orders.
16. Missing webhook recovered by backend API reconciliation.
17. Captured payment with temporary activation failure.
18. Repeat checkout while an earlier payment is unresolved.
19. Duplicate independent captured payment handling.
20. Refund/partial refund and approved fulfilment consequences.
21. Existing unrelated payment workflows remain functional.

Use Razorpay test mode with appropriate fixtures, mock replay tests, network throttling and offline simulation. Clearly distinguish tests actually run against Razorpay from mocked tests. Do not use live secrets or real purchases.

### Physical gifts and admin tests

- Successful purchase creates exactly one physical gift order with the purchased items.
- Old purchases preserve original quantity/price after config changes.
- Additional supported future physical gift renders correctly.
- Gift data not required before payment.
- Save/resume subscriber birth details, family profiles and shared address.
- Add, edit and remove draft family profiles; enforce purchased maximum under concurrent requests.
- Fewer than five confirmed family profiles handled according to approved policy; no silent forfeiture.
- Five complete profiles appear correctly in authorized admin detail/export.
- Requested vs manually prepared/printed quantity is accurate.
- Incomplete address or bracelet details are flagged.
- Package readiness matches approved fulfilment policy.
- Shipping address changes respect dispatch cutoff.
- Invalid admin transitions and unauthorized/other-user access rejected.
- Existing credit/coin/wallet and existing Kundali generation/purchase/report systems unchanged.
- No automatic report or PDF generation from this feature.

### Email tests

Correct recipient and order links, combined or accurate activation messages, duplicate event handling, transient provider outages, reminder eligibility and cancellation, dispatch tracking, refund notifications and no WhatsApp/SMS calls from this feature.

### Security and privacy

Review role permissions, object-level ownership, CSRF where relevant, rate limits, injection/XSS, input validation, secrets, payment tampering, webhook signature validation, event replay/concurrency, database integrity, admin export restrictions, family data consent/access/retention, secure links and log redaction. Use synthetic personal data in tests.

### Performance and operational reliability

Avoid heavy dependencies and unnecessary queries. Use pagination, indexed reconciliation queries, bounded worker concurrency, capped polling/backoff, existing caching where appropriate, durable retries and structured redacted logs. No unbounded database scans or background loops. Track unresolved payments, activation delays, unprocessed webhooks, overdue fulfilment and email failures.

### Business analytics

If existing analytics supports it, track offer views, subscribe clicks, checkout initiation, attempted/confirmed payment, actual subscription activation, gift details submission, requested printed Kundali count, physical shipment and delivery.

Count revenue only after trusted payment verification, not frontend callbacks. Exclude family birth details and sensitive shipping data from analytics.

### Final branch handover

Update HANDOFF.md with:

1. Actual architecture and completed phases.
2. All database migrations and compatibility notes.
3. Exact API routes, request/response schemas and examples.
4. Reusable checkout trigger and temporary banner replacement instructions.
5. Subscription plan/admin branch integration, Promotional Offers editor setup, price/gift publish workflow, admin audit history, public offer contract, quote/version policy, and file ownership boundaries.
6. Admin order detail structure, including family profiles and requested printed Kundali quantity.
7. Required environment variable names without values.
8. Razorpay test/live setup, webhook configuration, capture settings and recovery runbook.
9. Email configuration, scheduling and failure handling.
10. Test commands, actual results and outstanding manual checks.
11. Known limitations, integration dependencies and approved decisions.
12. Changed files, migration sequence, branch merge recommendations and rollback approach.

Do not claim deployment or end-to-end production readiness if a genuine integration dependency or required test remains unverified.

**Gate:** Relevant automated checks, integration verification, security review and handover are complete; unresolved items are explicitly documented.

## 6. Definition of done

- A dedicated admin Promotional Offers section is usable end-to-end: create/edit draft, set explicit selling price, add/remove gifts, preview, publish/disable and view history. ₹499 is only the initial admin-configured launch value.
- Admin can change price without code edits, deployment or Razorpay dashboard configuration; all new purchases use the active published version, stale quotes trigger customer confirmation, and previous purchases retain their exact amount/gifts.
- Promotional offer pricing is separate from core plan pricing, while using the shared subscription architecture and established permissions.
- Dedicated admin order and fulfilment section exposes historical paid price and gift preparation data without granting unauthorized pricing permissions.
- The temporary banner can be replaced without changing checkout logic.
- Existing authentication resumes checkout after login.
- The customer can pay quickly without lengthy birth/shipping forms.
- Existing Razorpay integration is reused with secure capture verification.
- Slow internet, lost callbacks, missing webhooks and restarts are recoverable through trusted verification and persistent reconciliation.
- Duplicate/concurrent events do not cause duplicate subscription activation, gift packages or email events.
- Existing subscription activation is reliable; paid but temporarily unactivated orders remain recoverable.
- Post-payment gift form stores subscriber birth data, up to five family members' information and shared shipping/billing details.
- All four benefit types are represented as physical gifts, including printed Kundali hard copies.
- No modifications or dependence on existing credit, coin, wallet, Kundali generation or report systems.
- Admin can review all necessary information and manually fulfil/print/dispatch gifts.
- Customers can save and resume forms and see relevant shipment status.
- Email-only notifications are reliable, accurate and appropriately deduplicated.
- Existing MyBhagya features and roles remain functional.
- The final banner/admin developer has a stable, documented integration contract.
- Test evidence, decisions, remaining blockers and handover are maintained in the repository.

**Begin with Phase 0.** Read the repository instructions and relevant skill files, audit the codebase, establish a persistent plan, ask only genuinely necessary questions, and execute the subsequent phases automatically with verification gates. Do not require the user to paste the master prompt again.

## 7. Resume command for future sessions

Read the subscription IMPLEMENTATION_PROGRESS.md, IMPLEMENTATION_PLAN.md, DECISIONS.md, API_CONTRACT.md and associated documentation. Continue from the last incomplete phase using the approved scope and verification gates. Do not repeat completed work, reintroduce digital credits or WhatsApp, or expand scope without authorization.
