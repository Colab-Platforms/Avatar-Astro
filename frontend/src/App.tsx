import { lazy, Suspense, useEffect, useLayoutEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useRemountOnAccountSwitch } from "@/features/profile/accountEpoch";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import Layout from "./components/Layout";
import { NavigationProvider } from "./context/NavigationContext";
import PageTransition from "./components/PageTransition";
import Index from "./pages/Index";
import DailyHoroscopes from "./pages/DailyHoroscopes";
import SubscriptionOfferPopup from "./components/promo/SubscriptionOfferPopup";
import ZodiacSigns from "./pages/ZodiacSigns";
import ZodiacDetail from "./pages/ZodiacDetail";
import CompatibilityChecker from "./pages/CompatibilityChecker";
import BirthChart from "./pages/BirthChart";
import NameDestinyReportPage from "./pages/NameDestinyReportPage";
import Blog from "./pages/Blog";
import BlogArticle from "./pages/BlogArticle";
import About from "./pages/About";
import Contact from "./pages/Contact";
import PalmReading from "./pages/PalmReading";
import InnerVoice from "./pages/InnerVoice";
import InnerVoiceChat from "./pages/InnerVoiceChat";
import InnerVoiceDashboard from "./pages/InnerVoiceDashboard";
import FutureLifePath from "./pages/FutureLifePath";
import InnerVoiceWisdom from "./pages/InnerVoiceWisdom";
import TarotExperience from "./pages/TarotExperience";
import SolarSystem from "./pages/SolarSystem";
import NotFound from "./pages/NotFound";
import { PublicRoute } from "./routes/PublicRoute";
import { GoogleOnboardingRoute, ProtectedRoute } from "./routes/ProtectedRoute";
import SignInPrompt from "./components/SignInPrompt";
import AnnouncementBar from "./components/AnnouncementBar";
import FeatureRouteGuard from "./components/FeatureRouteGuard";
import Faq from "./pages/Faq";
import { AdminRoute } from "./routes/AdminRoute";
import { LegacyShell, MainOnly } from "./features/admin/panel/guards";
import Loader from "./components/Loader/Loader";

const BabyNameJyotish = lazy(() => import("./pages/BabyNameJyotish"));
const LuckyVehicleNumber = lazy(() => import("./pages/LuckyVehicleNumber"));
const MuhuratFinder = lazy(() => import("./pages/MuhuratFinder"));
const LoginPage = lazy(() => import("./features/auth/pages/LoginPage"));
const RegisterPage = lazy(() => import("./features/auth/pages/RegisterPage"));
const VerifyOtpPage = lazy(() => import("./features/auth/pages/VerifyOtpPage"));
const ForgotPasswordPage = lazy(
  () => import("./features/auth/pages/ForgotPasswordPage"),
);
const ResetPasswordPage = lazy(
  () => import("./features/auth/pages/ResetPasswordPage"),
);
const GoogleOnboardingPage = lazy(
  () => import("./features/auth/pages/GoogleOnboardingPage"),
);

const AdminLayout = lazy(
  () => import("./features/admin/components/AdminLayout"),
);
const AdminDashboardPage = lazy(
  () => import("./features/admin/pages/Dashboard"),
);
const AdminPujaPage = lazy(() => import("./features/admin/pages/Puja"));
const AdminUsersPage = lazy(
  () => import("./features/admin/panel/pages/UsersPage"),
);
const AdminCustomerDetailPage = lazy(
  () => import("./features/admin/panel/pages/CustomerDetailPage"),
);
const AdminAdminsPage = lazy(
  () => import("./features/admin/panel/pages/AdminsPage"),
);
const AdminCustomerLibraryPage = lazy(
  () => import("./features/admin/panel/pages/CustomerLibraryPage"),
);
const AdminToolsPage = lazy(
  () => import("./features/admin/panel/pages/ToolsPage"),
);
const AdminToolPricingPage = lazy(
  () => import("./features/admin/panel/pages/ToolPricingPage"),
);
const AdminBillingFailuresPage = lazy(
  () => import("./features/admin/panel/pages/BillingFailuresPage"),
);
const AdminAstrologyAudioPage = lazy(
  () => import("./features/admin/panel/pages/AstrologyAudioPage"),
);
const AdminActivityPage = lazy(
  () => import("./features/admin/panel/pages/ActivityPage"),
);
const AdminChatEscalationsPage = lazy(
  () => import("./features/admin/panel/pages/ChatEscalationsPage"),
);
const AdminInnerVoicePage = lazy(
  () => import("./features/admin/panel/pages/InnerVoiceAdminPage"),
);
const AdminKnowledgeBasePage = lazy(
  () => import("./features/admin/panel/pages/KnowledgeBasePage"),
);
const AdminDevotionPage = lazy(() =>
  import("./features/admin/panel/pages/CatalogPages").then((m) => ({
    default: m.DevotionAdminPage,
  })),
);
// Shop disabled
// const AdminShopOrdersPage = lazy(() =>
//   import("./features/admin/panel/pages/CatalogPages").then((m) => ({
//     default: m.ShopAdminPage,
//   })),
// );
const AdminPaymentsPage = lazy(() =>
  import("./features/admin/panel/pages/CatalogPages").then((m) => ({
    default: m.PaymentsAdminPage,
  })),
);
const AdminOffersPage = lazy(
  () => import("./features/admin/subscriptions/OffersPage"),
);
const SubscribePage = lazy(() => import("./features/subscription/SubscribePage"));
const OrderStatusPage = lazy(
  () => import("./features/subscription/OrderStatusPage"),
);
const AdminOfferEditorPage = lazy(
  () => import("./features/admin/subscriptions/OfferEditorPage"),
);
const AdminOrdersPage = lazy(
  () => import("./features/admin/subscriptions/OrdersPage"),
);
const AdminOrderPage = lazy(
  () => import("./features/admin/subscriptions/OrderPage"),
);
const AdminFulfilmentPage = lazy(
  () => import("./features/admin/subscriptions/FulfilmentPage"),
);
const AdminContactMessagesPage = lazy(
  () => import("./features/admin/panel/pages/ContactMessagesPage"),
);
const AdminPromoGiftsPage = lazy(() =>
  import("./features/admin/panel/pages/PromoOffersPage").then((m) => ({ default: m.GiftManagementPage })),
);
const AdminPromoPlacementsPage = lazy(() =>
  import("./features/admin/panel/pages/PromoOffersPage").then((m) => ({ default: m.BannerPlacementsPage })),
);
const AdminPromoOffersPage = lazy(
  () => import("./features/admin/panel/pages/PromoOffersPage"),
);
const AdminBlogPage = lazy(
  () => import("./features/admin/panel/pages/BlogPage"),
);
const AdminContentPage = lazy(
  () => import("./features/admin/panel/pages/ContentPage"),
);
const AdminIntegrationsPage = lazy(
  () => import("./features/admin/panel/pages/IntegrationsPage"),
);
const AdminReportsPage = lazy(
  () => import("./features/admin/panel/pages/ReportsPage"),
);
const AdminSettingsPage = lazy(
  () => import("./features/admin/panel/pages/SettingsAuditPage"),
);
const DashboardLayout = lazy(
  () => import("./features/dashboard/DashboardLayout"),
);
const DashboardHome = lazy(() =>
  import("./features/dashboard/library/pages").then((m) => ({
    default: m.Overview,
  })),
);
const WalletPage = lazy(() => import("./features/wallet/pages/WalletPage"));
const MyReadings = lazy(() =>
  import("./features/dashboard/library/pages").then((m) => ({
    default: m.MyReadings,
  })),
);
const ReadingDetail = lazy(() =>
  import("./features/dashboard/library/pages").then((m) => ({
    default: m.ReadingDetail,
  })),
);
const MyActivity = lazy(() =>
  import("./features/dashboard/library/pages").then((m) => ({
    default: m.MyActivity,
  })),
);
const SavedItems = lazy(() =>
  import("./features/dashboard/library/pages").then((m) => ({
    default: m.Saved,
  })),
);
const MyConversations = lazy(() =>
  import("./features/dashboard/library/pages").then((m) => ({
    default: m.Conversations,
  })),
);
const ConversationDetail = lazy(() =>
  import("./features/dashboard/library/pages").then((m) => ({
    default: m.ConversationDetail,
  })),
);
const MyBookings = lazy(() =>
  import("./features/dashboard/library/pages").then((m) => ({
    default: m.MyBookings,
  })),
);
const MyOrders = lazy(() =>
  import("./features/dashboard/library/pages").then((m) => ({
    default: m.MyOrders,
  })),
);
const MyGiftsPage = lazy(() => import("./features/subscription/MyGiftsPage"));
const GiftDetailsPage = lazy(() => import("./features/subscription/GiftDetailsPage"));
const ProfileSettings = lazy(() =>
  import("./features/dashboard/DashboardPages").then((m) => ({
    default: m.ProfileSettings,
  })),
);
const AdminChadhawaPage = lazy(() => import("./features/admin/pages/Chadhawa"));
// Shop disabled
// const AdminShopCategoriesPage = lazy(
//   () => import("./features/admin/pages/ShopCategories"),
// );
// const AdminShopProductsPage = lazy(
//   () => import("./features/admin/pages/ShopProducts"),
// );
const AdminDevotionLibraryPage = lazy(
  () => import("./features/admin/pages/DevotionLibrary"),
);

const PujaPage = lazy(() => import("./pages/Puja/index"));
const PujaDetail = lazy(() => import("./pages/Puja/PujaDetail"));
const ChadhawaPage = lazy(() => import("./pages/Chadhawa/index"));
const ChadhawaDetail = lazy(() => import("./pages/Chadhawa/ChadhawaDetail"));
const RatnaJyotish = lazy(() => import("./pages/RatnaJyotish"));
const RatnaJyotishResult = lazy(() => import("./pages/RatnaJyotishResult"));
const Astrologers = lazy(() => import("./pages/Astrologers"));
const AstrologerProfile = lazy(() => import("./pages/AstrologerProfile"));
const BecomeAstrologerPage = lazy(
  () => import("./features/astrologer/pages/BecomeAstrologerPage"),
);
const ApplicationWizardPage = lazy(
  () => import("./features/astrologer/pages/ApplicationWizardPage"),
);
const AstrologerDashboardLayout = lazy(
  () => import("./features/astrologer/workspace/AstrologerDashboardLayout"),
);
const AstrologerDashboardPage = lazy(
  () => import("./features/astrologer/workspace/pages/AstrologerDashboardPage"),
);
const AstrologerChatPage = lazy(
  () => import("./features/astrologer/workspace/pages/AstrologerChatPage"),
);
const AstrologerPayoutPage = lazy(
  () => import("./features/astrologer/workspace/pages/AstrologerPayoutPage"),
);
const UserChatPage = lazy(() => import("./features/chat/pages/UserChatPage"));
const UserConversationsPage = lazy(
  () => import("./features/chat/pages/UserConversationsPage"),
);
const AdminAstrologersOverviewPage = lazy(
  () => import("./features/admin/astrologers/pages/AstrologersOverviewPage"),
);
const AdminAstrologerApplicationsPage = lazy(
  () => import("./features/admin/astrologers/pages/AstrologerApplicationsPage"),
);
const AdminAstrologerApplicationDetailPage = lazy(
  () =>
    import("./features/admin/astrologers/pages/AstrologerApplicationDetailPage"),
);
const AdminAstrologerSettingsPage = lazy(
  () => import("./features/admin/astrologers/pages/AstrologerSettingsPage"),
);
const AdminAstrologerPayoutsPage = lazy(
  () => import("./features/admin/astrologers/pages/AstrologerPayoutsPage"),
);
const AdminAstrologerPayoutDetailPage = lazy(
  () => import("./features/admin/astrologers/pages/AstrologerPayoutDetailPage"),
);
// Shop disabled
// const ShopPage = lazy(() => import("./pages/Shop/index"));
// const ShopDetail = lazy(() => import("./pages/Shop/ShopDetail"));
const AvatarLivePage = lazy(() => import("./pages/AvatarLive/index"));
const DarshanPage = lazy(() => import("./pages/AvatarLive/DarshanPage"));
const DarshanDetail = lazy(() => import("./pages/AvatarLive/DarshanDetail"));
const SpiritualBooksPage = lazy(
  () => import("./pages/devotion/SpiritualBooks"),
);
const MantrasChantsPage = lazy(() => import("./pages/devotion/MantrasChants"));
const FamilyPage = lazy(() => import("./pages/AvatarLive/FamilyPage"));

const LazyFallback = () => <div className="min-h-screen" />;

/** The old /admin/users address now lives at /admin/customers; bookmarks and filters keep working. */
const LegacyUsersRedirect = () => {
  const loc = useLocation();
  const params = new URLSearchParams(loc.search);
  params.delete("role"); // customers only; the role filter no longer exists
  const qs = params.toString();
  return <Navigate to={`/admin/customers${qs ? `?${qs}` : ""}`} replace />;
};

const AdminLazyFallback = () => (
  <div className="flex min-h-screen items-center justify-center bg-[#FFF8F3]">
    <Loader />
  </div>
);

const queryClient = new QueryClient();

// Forces the viewport to the top, then re-asserts it for a few more animation
// frames. A single scrollTo call isn't reliable here: GSAP's ScrollTrigger
// (used for scroll-reveal animations on several pages) resets
// history.scrollRestoration back to "auto" on its own refresh cycle, which
// re-enables the browser's native back/forward scroll restoration — that
// native restore can land *after* a single corrective scrollTo call,
// especially on the Back/Forward buttons. Repeating the correction across a
// few frames wins that race regardless of exactly when it fires.
const forceScrollTop = () => {
  const toTop = () =>
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  toTop();
  let frames = 4;
  const reassert = () => {
    toTop();
    if (--frames > 0) requestAnimationFrame(reassert);
  };
  requestAnimationFrame(reassert);
};

export const AnimatedRoutes = () => {
  const location = useLocation();
  // Changes when someone logs out or another account signs in, so no page keeps the previous person's saved details.
  const accountEpoch = useRemountOnAccountSwitch();

  // Reset scroll to top on every route change, before the browser paints —
  // so the new page always opens at its hero section, never at wherever the
  // previous page happened to be scrolled to.
  useLayoutEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    forceScrollTop();
  }, [location.pathname]);

  // No AnimatePresence "wait" here: it held the previous page mounted while its exit animation ran, so a
  // quick Back/Forward could land on (or briefly mount) a stale route. Keying Routes by pathname swaps
  // pages immediately; PageTransition still fades each new page in.
  return (
    <Routes location={location} key={`${location.pathname}:${accountEpoch}`}>
      <Route
        path="/"
        element={
          <PageTransition>
            <Index />
          </PageTransition>
        }
      />
      <Route
        path="/horoscopes"
        element={
          <PageTransition>
            <DailyHoroscopes />
          </PageTransition>
        }
      />
      <Route
        path="/zodiac"
        element={
          <PageTransition>
            <ZodiacSigns />
          </PageTransition>
        }
      />
      <Route
        path="/zodiac/:sign"
        element={
          <PageTransition>
            <ZodiacDetail />
          </PageTransition>
        }
      />
      <Route
        path="/compatibility"
        element={
          <PageTransition>
            <CompatibilityChecker />
          </PageTransition>
        }
      />
      <Route
        path="/birth-chart"
        element={
          <PageTransition>
            <BirthChart />
          </PageTransition>
        }
      />
      <Route
        path="/name-destiny-report"
        element={
          <PageTransition>
            <NameDestinyReportPage />
          </PageTransition>
        }
      />
      <Route
        path="/blog"
        element={
          <PageTransition>
            <Blog />
          </PageTransition>
        }
      />
      <Route
        path="/blog/:slug"
        element={
          <PageTransition>
            <BlogArticle />
          </PageTransition>
        }
      />
      <Route
        path="/about"
        element={
          <PageTransition>
            <About />
          </PageTransition>
        }
      />
      <Route
        path="/faq"
        element={
          <PageTransition>
            <Faq />
          </PageTransition>
        }
      />
      <Route
        path="/subscribe/:slug"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <SubscribePage />
            </Suspense>
          </PageTransition>
        }
      />
      <Route element={<ProtectedRoute />}>
        <Route
          path="/subscribe/orders/:id"
          element={
            <PageTransition>
              <Suspense fallback={<LazyFallback />}>
                <OrderStatusPage />
              </Suspense>
            </PageTransition>
          }
        />
      </Route>
      <Route
        path="/contact"
        element={
          <PageTransition>
            <Contact />
          </PageTransition>
        }
      />
      <Route
        path="/palm-reading"
        element={
          <PageTransition>
            <PalmReading />
          </PageTransition>
        }
      />
      <Route
        path="/inner-voice"
        element={
          <PageTransition>
            <InnerVoice />
          </PageTransition>
        }
      />
      <Route
        path="/inner-voice/chat"
        element={
          <PageTransition>
            <InnerVoiceChat />
          </PageTransition>
        }
      />
      <Route
        path="/inner-voice/dashboard"
        element={
          <PageTransition>
            <InnerVoiceDashboard />
          </PageTransition>
        }
      />
      <Route
        path="/inner-voice/future-path"
        element={
          <PageTransition>
            <FutureLifePath />
          </PageTransition>
        }
      />
      {/* Karma Journal was replaced by Future Life Path Prediction; keep old links working. */}
      <Route
        path="/inner-voice/journal"
        element={<Navigate to="/inner-voice/future-path" replace />}
      />
      <Route
        path="/inner-voice/wisdom"
        element={
          <PageTransition>
            <InnerVoiceWisdom />
          </PageTransition>
        }
      />
      <Route
        path="/tarot"
        element={
          <PageTransition>
            <TarotExperience />
          </PageTransition>
        }
      />
      <Route
        path="/puja"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <PujaPage />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/puja/:slug"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <PujaDetail />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/chadhawa"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <ChadhawaPage />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/chadhawa/:slug"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <ChadhawaDetail />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/muhurat-finder"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <MuhuratFinder />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/lucky-vehicle-number"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <LuckyVehicleNumber />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/baby-name-jyotish"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <BabyNameJyotish />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/ratna-jyotish"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <RatnaJyotish />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/ratna-jyotish/result"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <RatnaJyotishResult />
            </Suspense>
          </PageTransition>
        }
      />
      {/* Legacy alias: old gemstone-calculator links keep working. */}
      <Route
        path="/gemstone-calculator"
        element={<Navigate to="/ratna-jyotish" replace />}
      />
      <Route
        path="/become-astrologer"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <BecomeAstrologerPage />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/astrologers"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <Astrologers />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/astrologers/:slug"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <AstrologerProfile />
            </Suspense>
          </PageTransition>
        }
      />
      {/* Shop disabled
      <Route
        path="/shop"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <ShopPage />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/shop/:slug"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <ShopDetail />
            </Suspense>
          </PageTransition>
        }
      />
      */}
      <Route
        path="/avatar-live"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <AvatarLivePage />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/avatar-live/darshan"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <DarshanPage />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/avatar-live/darshan/:slug"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <DarshanDetail />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/devotion"
        element={<Navigate to="/devotion/books" replace />}
      />
      <Route
        path="/books-and-mantras"
        element={<Navigate to="/devotion/books" replace />}
      />
      <Route
        path="/devotion/books"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <SpiritualBooksPage />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/devotion/mantras-chants"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <MantrasChantsPage />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="/avatar-live/family"
        element={
          <PageTransition>
            <Suspense fallback={<LazyFallback />}>
              <FamilyPage />
            </Suspense>
          </PageTransition>
        }
      />
      <Route
        path="*"
        element={
          <PageTransition>
            <NotFound />
          </PageTransition>
        }
      />
    </Routes>
  );
};

const App = () => {
  // Backstop for the browser Back/Forward buttons: native popstate scroll
  // restoration happens before any React re-render can run, so the
  // per-route useLayoutEffect above can lose that race. A direct popstate
  // listener corrects it immediately, independent of React's render timing.
  useEffect(() => {
    const handlePopState = () => forceScrollTop();
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <BrowserRouter>
          <Toaster />
          <Sonner />
          {/* The old Install App pop-up (src/pwa/InstallPrompt.tsx) is intentionally no longer mounted. */}
          <SubscriptionOfferPopup />
          <SignInPrompt />
          <AnnouncementBar />
          <Routes>
            {/* Full-screen standalone pages (no Layout/Navbar) */}
            <Route path="/solar-system" element={<SolarSystem />} />

            {/* Auth — public (redirect if already signed in) */}
            <Route element={<PublicRoute />}>
              <Route
                path="/login"
                element={
                  <Suspense fallback={<LazyFallback />}>
                    <LoginPage />
                  </Suspense>
                }
              />
              <Route
                path="/register"
                element={
                  <Suspense fallback={<LazyFallback />}>
                    <RegisterPage />
                  </Suspense>
                }
              />
              <Route
                path="/verify-otp"
                element={
                  <Suspense fallback={<LazyFallback />}>
                    <VerifyOtpPage />
                  </Suspense>
                }
              />
              <Route
                path="/forgot-password"
                element={
                  <Suspense fallback={<LazyFallback />}>
                    <ForgotPasswordPage />
                  </Suspense>
                }
              />
              <Route
                path="/reset-password"
                element={
                  <Suspense fallback={<LazyFallback />}>
                    <ResetPasswordPage />
                  </Suspense>
                }
              />
            </Route>

            {/* Google onboarding — authenticated but profile incomplete */}
            <Route element={<GoogleOnboardingRoute />}>
              <Route
                path="/google-onboarding"
                element={
                  <Suspense fallback={<LazyFallback />}>
                    <GoogleOnboardingPage />
                  </Suspense>
                }
              />
            </Route>

            {/* Admin — own layout (no public CosmicBackground / Navbar) */}
            <Route element={<AdminRoute />}>
              <Route
                path="/admin"
                element={
                  <Suspense fallback={<AdminLazyFallback />}>
                    <AdminLayout />
                  </Suspense>
                }
              >
                <Route
                  index
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <AdminDashboardPage />
                    </Suspense>
                  }
                />
                <Route
                  path="customers"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminUsersPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="customers/:id"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminCustomerDetailPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route path="users" element={<LegacyUsersRedirect />} />
                <Route
                  path="admins"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminAdminsPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="customer-library"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminCustomerLibraryPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="activity"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminActivityPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="tools"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminToolsPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="tool-pricing"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminToolPricingPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="billing-failures"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminBillingFailuresPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="astrology-audio"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminAstrologyAudioPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="inner-voice"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminInnerVoicePage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="knowledge"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminKnowledgeBasePage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="chat-escalations"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminChatEscalationsPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="devotion"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminDevotionPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                {/* Shop disabled
                <Route
                  path="shop-orders"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminShopOrdersPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                */}
                <Route
                  path="contact-messages"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminContactMessagesPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="promo-offer-gifts"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminPromoGiftsPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="promo-offer-placements"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminPromoPlacementsPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="promo-offers"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminPromoOffersPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="blog"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminBlogPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="content"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminContentPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="subscriptions/offers"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminOffersPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="subscriptions/offers/new"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminOfferEditorPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="subscriptions/offers/:id"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminOfferEditorPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="subscriptions/orders"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminOrdersPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="subscriptions/orders/:id"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminOrderPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="subscriptions/fulfilment"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminFulfilmentPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="payments"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminPaymentsPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="integrations"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminIntegrationsPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="reports"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminReportsPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="settings"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminSettingsPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="astrologers"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminAstrologersOverviewPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="astrologers/applications"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminAstrologerApplicationsPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="astrologers/applications/:id"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminAstrologerApplicationDetailPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="astrologers/payouts"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminAstrologerPayoutsPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="astrologers/payouts/:id"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminAstrologerPayoutDetailPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="astrologers/settings"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <MainOnly>
                        <AdminAstrologerSettingsPage />
                      </MainOnly>
                    </Suspense>
                  }
                />
                <Route
                  path="puja"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <LegacyShell>
                        <AdminPujaPage />
                      </LegacyShell>
                    </Suspense>
                  }
                />
                <Route
                  path="chadhawa"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <LegacyShell>
                        <AdminChadhawaPage />
                      </LegacyShell>
                    </Suspense>
                  }
                />
                {/* Shop disabled
                <Route
                  path="shop/categories"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <LegacyShell>
                        <AdminShopCategoriesPage />
                      </LegacyShell>
                    </Suspense>
                  }
                />
                <Route
                  path="shop/products"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <LegacyShell>
                        <AdminShopProductsPage />
                      </LegacyShell>
                    </Suspense>
                  }
                />
                */}
                <Route
                  path="devotion-library"
                  element={
                    <Suspense fallback={<AdminLazyFallback />}>
                      <LegacyShell>
                        <AdminDevotionLibraryPage />
                      </LegacyShell>
                    </Suspense>
                  }
                />
              </Route>
            </Route>

            {/* User dashboard — signed-in users only; data is scoped server-side by token */}
            <Route element={<ProtectedRoute />}>
              <Route
                path="/dashboard"
                element={
                  <NavigationProvider>
                    <Suspense fallback={<LazyFallback />}>
                      <DashboardLayout />
                    </Suspense>
                  </NavigationProvider>
                }
              >
                <Route
                  index
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <DashboardHome />
                    </Suspense>
                  }
                />
                <Route
                  path="wallet"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <WalletPage />
                    </Suspense>
                  }
                />
                <Route
                  path="chats"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <UserConversationsPage />
                    </Suspense>
                  }
                />
                <Route
                  path="chats/:sessionId"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <UserConversationsPage />
                    </Suspense>
                  }
                />
                <Route
                  path="readings"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <MyReadings />
                    </Suspense>
                  }
                />
                <Route
                  path="readings/:id"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <ReadingDetail />
                    </Suspense>
                  }
                />
                <Route
                  path="activity"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <MyActivity />
                    </Suspense>
                  }
                />
                <Route
                  path="saved"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <SavedItems />
                    </Suspense>
                  }
                />
                <Route
                  path="conversations"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <MyConversations />
                    </Suspense>
                  }
                />
                <Route
                  path="conversations/:id"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <ConversationDetail />
                    </Suspense>
                  }
                />
                <Route
                  path="bookings"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <MyBookings />
                    </Suspense>
                  }
                />
                <Route
                  path="orders"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <MyOrders />
                    </Suspense>
                  }
                />
                <Route
                  path="gifts"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <MyGiftsPage />
                    </Suspense>
                  }
                />
                <Route
                  path="gifts/:orderId"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <GiftDetailsPage />
                    </Suspense>
                  }
                />
                <Route
                  path="astrology"
                  element={<Navigate to="/dashboard/readings" replace />}
                />
                <Route
                  path="inner-voice"
                  element={<Navigate to="/dashboard/conversations" replace />}
                />
                <Route
                  path="devotion"
                  element={<Navigate to="/dashboard/bookings" replace />}
                />
                <Route
                  path="profile"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <ProfileSettings />
                    </Suspense>
                  }
                />
              </Route>
              <Route
                path="/astrologer-application"
                element={
                  <Suspense fallback={<LazyFallback />}>
                    <ApplicationWizardPage />
                  </Suspense>
                }
              />
              <Route
                path="/astrologer-dashboard"
                element={
                  <Suspense fallback={<LazyFallback />}>
                    <AstrologerDashboardLayout />
                  </Suspense>
                }
              >
                <Route
                  index
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <AstrologerDashboardPage />
                    </Suspense>
                  }
                />
                <Route
                  path="chat"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <AstrologerChatPage />
                    </Suspense>
                  }
                />
                <Route
                  path="chat/:sessionId"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <AstrologerChatPage />
                    </Suspense>
                  }
                />
                <Route
                  path="payout"
                  element={
                    <Suspense fallback={<LazyFallback />}>
                      <AstrologerPayoutPage />
                    </Suspense>
                  }
                />
              </Route>
              <Route
                path="/chat/:sessionId"
                element={
                  <Suspense fallback={<LazyFallback />}>
                    <UserChatPage />
                  </Suspense>
                }
              />
            </Route>

            {/* All other pages with Layout */}
            <Route
              path="*"
              element={
                <>
                  <NavigationProvider>
                    <Layout>
                      <FeatureRouteGuard>
                        <AnimatedRoutes />
                      </FeatureRouteGuard>
                    </Layout>
                  </NavigationProvider>
                </>
              }
            />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
