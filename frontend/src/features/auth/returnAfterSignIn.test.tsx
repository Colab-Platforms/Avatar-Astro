// C1: whichever way a customer signs in, they come back to the page that sent them. Real routes and pages; only the API is faked.
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PublicRoute } from "@/routes/PublicRoute";
import { GoogleOnboardingRoute } from "@/routes/ProtectedRoute";
import { useAuthStore } from "@/store/authStore";
import { rememberReturnPath } from "@/lib/returnPath";
import { authApi } from "./api/authApi";
import GoogleOnboardingPage from "./pages/GoogleOnboardingPage";
import LoginPage from "./pages/LoginPage";
import VerifyOtpPage from "./pages/VerifyOtpPage";
import { getPostAuthPath } from "./utils/postAuthRedirect";

vi.mock("./api/authApi", () => ({ authApi: { login: vi.fn(), googleLogin: vi.fn(), verifyOtp: vi.fn(), resendOtp: vi.fn(), completeGoogleProfile: vi.fn() } }));
vi.mock("./components/GoogleAuthButton", () => ({ GoogleAuthButton: ({ onCredential }: { onCredential: (t: string) => void }) => <button type="button" onClick={() => onCredential("t")}>Google</button> }));
vi.mock("./components/OtpForm", () => ({ OtpForm: (p: { onSubmit: (o: string) => Promise<void>; onVerified: () => void }) => <button type="button" onClick={() => void p.onSubmit("123456").then(p.onVerified)}>Verify</button> }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const api = vi.mocked(authApi);
const user = (over = {}) => ({ id: "u1", firstName: "Asha", lastName: "Rao", email: "asha@example.test", phoneNo: null, profileCompleted: true, userRoleMappings: [{ role: { name: "USER" } }], ...over });
const session = (over = {}) => ({ user: user(over), accessToken: "a", refreshToken: "r" }) as never;

function start(path: string, state?: object) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[{ pathname: path, state }]}>
        <Routes>
          <Route element={<PublicRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<p>register</p>} />
            <Route path="/verify-otp" element={<VerifyOtpPage />} />
          </Route>
          <Route element={<GoogleOnboardingRoute />}><Route path="/google-onboarding" element={<GoogleOnboardingPage />} /></Route>
          <Route path="/" element={<p>home page</p>} />
          <Route path="/admin" element={<p>admin page</p>} />
          <Route path="/subscribe/launch-offer" element={<p>checkout page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  useAuthStore.setState({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false, hasHydrated: true });
});

describe("C1: back to checkout after signing in", () => {
  beforeEach(() => rememberReturnPath("/subscribe/launch-offer"));

  it("with a password", async () => {
    api.login.mockResolvedValue(session());
    start("/login");
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "asha@example.test" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Passw0rd" } });
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }));
    expect(await screen.findByText("checkout page")).toBeInTheDocument();
  });

  it("with Google", async () => {
    api.googleLogin.mockResolvedValue(session());
    start("/login");
    fireEvent.click(screen.getByRole("button", { name: "Google" }));
    expect(await screen.findByText("checkout page")).toBeInTheDocument();
  });

  it("after registering and entering the emailed code", async () => {
    api.verifyOtp.mockResolvedValue(session());
    start("/verify-otp", { email: "asha@example.test", type: "REGISTER" });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByText("checkout page")).toBeInTheDocument();
  });

  it("after registering and verifying the phone, which only stores the session", async () => {
    start("/register");
    act(() => useAuthStore.getState().setSession(session()));
    expect(await screen.findByText("checkout page")).toBeInTheDocument();
    expect(getPostAuthPath(null)).toBe("/subscribe/launch-offer");
  });

  it("a new Google account finishes its profile first, then goes back", async () => {
    api.googleLogin.mockResolvedValue(session({ profileCompleted: false }));
    start("/login");
    fireEvent.click(screen.getByRole("button", { name: "Google" }));
    expect(await screen.findByText("Complete Your Profile")).toBeInTheDocument();
    act(() => useAuthStore.getState().setUser(user() as never));
    expect(await screen.findByText("checkout page")).toBeInTheDocument();
  });
});

describe("without a remembered page nothing changes", () => {
  it("customers go home, admins to the admin panel, new Google accounts to their profile", async () => {
    expect(getPostAuthPath(user() as never)).toBe("/");
    expect(getPostAuthPath(user({ userRoleMappings: [{ role: { name: "SUPERADMIN" } }] }) as never)).toBe("/admin");
    expect(getPostAuthPath(user({ profileCompleted: false }) as never)).toBe("/google-onboarding");
    start("/register");
    act(() => useAuthStore.getState().setSession(session()));
    await waitFor(() => expect(screen.getByText("home page")).toBeInTheDocument());
  });
});
