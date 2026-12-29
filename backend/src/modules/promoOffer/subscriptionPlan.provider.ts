/**
 * Integration contract with the subscription management module (owned by another developer).
 *
 * The promo banner NEVER stores or computes a price. It asks this provider for the plan by id, every time it is
 * served, so the subscription module stays the single source of truth for price, validity and checkout.
 *
 * Expected real endpoints (to be confirmed with the subscription developer):
 *   GET /api/subscription-plans/:id     -> SubscriptionPlanSummary
 *   GET /api/admin/subscription-plans   -> SubscriptionPlanSummary[]   (for the admin dropdown)
 *
 * Until those exist the mock below is used. It is on by default and switches off with SUBSCRIPTION_PLANS_MOCK=false.
 * Replace `mockProvider` with a thin call into the subscription module before production.
 */
export interface SubscriptionPlanSummary {
  id: string;
  name: string;
  /** Major units (rupees), exactly what checkout will charge. */
  price: number;
  currency: string;
  /** Plan validity as configured by the subscription module. null = not defined / not shown. */
  validityDays: number | null;
  isActive: boolean;
  /** Where the existing checkout flow starts for this plan. null until the subscription module defines it. */
  checkoutPath: string | null;
}

export interface SubscriptionPlanProvider {
  getPlan(id: string): Promise<SubscriptionPlanSummary | null>;
  listPlans(): Promise<SubscriptionPlanSummary[]>;
}

// TEMPORARY development placeholder. Not a source of truth.
// The real checkout route is not decided yet, so none is assumed: it is only set when SUBSCRIPTION_CHECKOUT_PATH_DEV is
// provided, and never in production.
const DEV_CHECKOUT = process.env.NODE_ENV !== "production" ? process.env.SUBSCRIPTION_CHECKOUT_PATH_DEV?.trim() || null : null;
const MOCK_PLANS: SubscriptionPlanSummary[] = [
  { id: "mock-plan-499", name: "MyBhagya Subscription", price: 499, currency: "INR", validityDays: null, isActive: true, checkoutPath: DEV_CHECKOUT },
];

const mockProvider: SubscriptionPlanProvider = {
  async getPlan(id) {
    if (process.env.SUBSCRIPTION_PLANS_MOCK === "false") return null;
    return MOCK_PLANS.find((p) => p.id === id) ?? null;
  },
  async listPlans() {
    return process.env.SUBSCRIPTION_PLANS_MOCK === "false" ? [] : MOCK_PLANS;
  },
};

let provider: SubscriptionPlanProvider = mockProvider;
export const usingMockPlans = () => provider === mockProvider;
/** The subscription module registers its implementation here (or replaces the mock above). */
export function setSubscriptionPlanProvider(p: SubscriptionPlanProvider) {
  provider = p;
}
export const getSubscriptionPlanProvider = () => provider;
