import { useEffect } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuthHydrated } from "@/features/auth/hooks/useAuthHydrated";
import { useSeo } from "@/hooks/useSeo";
import { AuthApiError } from "@/lib/authClient";
import { clearReturnPath, rememberReturnPath } from "@/lib/returnPath";
import { useAuthStore } from "@/store/authStore";
import { currentKey, offerKey, subscriptionApi } from "./api";
import { CheckoutForm } from "./CheckoutForm";
import { fmtIst } from "./offer";
import { OfferCard } from "./OfferCard";
import { PageSkeleton, Panel, primaryButton, secondaryButton, SubscriptionPage } from "./ui";

/** Buys one offer. Anyone can read it; paying needs an account with a finished profile. */
export default function SubscribePage() {
  const { slug = "" } = useParams();
  const { pathname } = useLocation();
  const ready = useAuthHydrated();
  const user = useAuthStore((s) => (s.isAuthenticated ? s.user : null));
  const canPay = !!user && user.profileCompleted !== false;
  const { data: offer, error, isPending, refetch } = useQuery({
    queryKey: offerKey(slug),
    queryFn: () => subscriptionApi.offer(slug),
    retry: (count, err) => !(err instanceof AuthApiError && err.status === 404) && count < 1,
  });
  // Read before the form appears, so nobody pays without seeing that two periods overlap. A failure must not stop a purchase.
  const current = useQuery({ queryKey: currentKey(user?.id ?? ""), queryFn: subscriptionApi.current, enabled: canPay, staleTime: 0, retry: false });
  useSeo({ title: offer ? `${offer.title} | MyBhagya` : "Offer | MyBhagya" });
  useEffect(() => { if (canPay) clearReturnPath(); }, [canPay]);
  const remember = () => rememberReturnPath(pathname);

  if (isPending || !ready || (canPay && current.isPending)) return <SubscriptionPage title="Review and pay"><PageSkeleton /></SubscriptionPage>;
  if (error instanceof AuthApiError && error.status === 404) {
    return (
      <SubscriptionPage title="This offer is not available">
        <p className="mt-3 text-home-muted">It may have ended, or the link may be wrong.</p>
        <Link to="/" className={`${primaryButton} mt-5`}>Go to the home page</Link>
      </SubscriptionPage>
    );
  }
  if (!offer) {
    return (
      <SubscriptionPage title="We could not load this offer">
        <p className="mt-3 text-home-muted">Check your connection and try again.</p>
        <button type="button" onClick={() => void refetch()} className={`${primaryButton} mt-5`}>Try again</button>
      </SubscriptionPage>
    );
  }

  return (
    <SubscriptionPage title="Review and pay">
      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <OfferCard title={offer.title} description={offer.description} pricePaise={offer.pricePaise} compareAtPaise={offer.compareAtPaise} plan={offer.plan} gifts={offer.gifts} endsAt={offer.endsAt && fmtIst(offer.endsAt)} />
        {canPay ? (
          <CheckoutForm key={user.id} offer={offer} user={user} current={current.data ?? null} />
        ) : user ? (
          <Panel title="One step before you pay">
            <p className="mt-2 text-sm leading-relaxed text-home-muted">Your profile is not finished. You will come back here afterwards.</p>
            <Link to="/google-onboarding" onClick={remember} className={`${primaryButton} mt-4 w-full`}>Complete your profile</Link>
          </Panel>
        ) : (
          <Panel title="Sign in to continue">
            <p className="mt-2 text-sm leading-relaxed text-home-muted">Your subscription is linked to your account. You will come back here after signing in.</p>
            <div className="mt-4 flex flex-col gap-3">
              <Link to="/login" onClick={remember} className={primaryButton}>Sign in</Link>
              <Link to="/register" onClick={remember} className={secondaryButton}>Create an account</Link>
            </div>
          </Panel>
        )}
      </div>
    </SubscriptionPage>
  );
}
