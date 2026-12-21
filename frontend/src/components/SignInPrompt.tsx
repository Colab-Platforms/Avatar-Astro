import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSignInPrompt } from "@/lib/authedFetch";
import { useAuthStore } from "@/store/authStore";
import { AuthTextField } from "@/features/auth/components/AuthTextField";
import { PasswordField } from "@/features/auth/components/PasswordField";
import { AuthSubmitButton } from "@/features/auth/components/AuthSubmitButton";
import { AuthDivider } from "@/features/auth/components/AuthDivider";
import { GoogleAuthButton } from "@/features/auth/components/GoogleAuthButton";
import { useGoogleLoginMutation, useLoginMutation } from "@/features/auth/hooks/useAuthMutations";
import { loginSchema, type LoginFormValues } from "@/features/auth/schemas/authSchemas";
import { safeZodResolver } from "@/features/auth/utils/safeZodResolver";
import { isAuthSession } from "@/features/auth/types";

/**
 * The one sign-in gate for every feature that produces a personal result.
 *
 * Features call requireSignIn(resume) when the visitor presses Generate. Signed out, this dialog opens
 * over the page, so nothing they typed or uploaded is lost. Signing in here (email or Google) runs the
 * pending action once. Closing the dialog runs nothing and leaves the form as it was. Creating an
 * account opens the registration page, because it needs OTP or phone verification; it returns here.
 */
const SignInPrompt = () => {
  const { open, hide, resume } = useSignInPrompt();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated && !!s.accessToken);
  const location = useLocation();
  const navigate = useNavigate();
  const from = location.pathname + location.search;

  const loginMutation = useLoginMutation();
  const googleMutation = useGoogleLoginMutation();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: safeZodResolver<LoginFormValues>(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  // Close if the visitor navigates elsewhere while it is open.
  useEffect(() => {
    hide();
  }, [location.pathname, hide]);

  // The session became valid while the dialog was open: carry on with what they were doing, exactly once.
  useEffect(() => {
    if (open && isAuthenticated) {
      reset();
      resume();
    }
  }, [open, isAuthenticated, resume, reset]);

  const onSubmit = handleSubmit(async (values) => {
    let result: Awaited<ReturnType<typeof loginMutation.mutateAsync>>;
    try {
      result = await loginMutation.mutateAsync({
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });
    } catch {
      return; // the mutation's onError already showed the message; the dialog stays open
    }
    if (!isAuthSession(result) && "requiresVerification" in result && result.requiresVerification) {
      hide();
      navigate("/verify-otp", { state: { email: values.email, type: "LOGIN" as const, from } });
    }
    // On success the session is stored and the effect above resumes the pending action.
  });

  const handleGoogle = async (idToken: string) => {
    await googleMutation.mutateAsync({ idToken });
  };

  const busy = loginMutation.isPending || googleMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && hide()}>
      <DialogContent
        className="flex max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] max-w-[480px] flex-col gap-0 overflow-hidden sm:max-h-[calc(100dvh-32px)] sm:w-[min(480px,calc(100vw-32px))] border-[#54202e]/30 bg-[#FFF8F3] p-0 text-[#45232a]"
        data-testid="signin-gate"
      >
        {/* The header (and the built-in close button beside it) never scrolls. Only the area below scrolls, and only on a screen too short for the whole form. */}
        <DialogHeader className="shrink-0 space-y-1.5 px-5 pb-2.5 pr-12 pt-5 text-left sm:px-6 sm:pt-6">
          <DialogTitle className="text-[22px] font-semibold leading-[1.25] text-[#54202e] sm:text-[24px]">Your cosmic insights are ready to be unlocked.</DialogTitle>
          <DialogDescription className="text-[14px] leading-[1.5] text-[#805B58] sm:text-[14px]">
            Please log in or create an account to view your personalized results. What you entered is kept, and your result
            will be prepared as soon as you sign in.
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 content-start gap-2.5 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
          <form onSubmit={onSubmit} className="space-y-2.5" noValidate>
            <AuthTextField label="Email" type="email" autoComplete="email" className="min-h-[44px] py-[9px]" error={errors.email?.message} {...register("email")} />
            <PasswordField label="Password" autoComplete="current-password" className="min-h-[44px] py-[9px]" error={errors.password?.message} {...register("password")} />
            <div className="flex justify-end">
              <Link to="/forgot-password" state={{ from }} onClick={hide} className="text-xs text-[#54202e] underline underline-offset-2">
                Forgot password?
              </Link>
            </div>
            <AuthSubmitButton loading={loginMutation.isPending} loadingText="Signing in…" className="min-h-[48px] !py-0">
              Continue to Login
            </AuthSubmitButton>
          </form>

          <div className="-my-1">
            <AuthDivider />
          </div>
          <GoogleAuthButton onCredential={handleGoogle} disabled={busy} />

          <div className="flex items-center gap-3">
            <Link
              to="/register"
              state={{ from }}
              onClick={hide}
              className="flex-1 rounded-lg border border-[#54202e]/50 px-4 py-2 text-center text-[13px] font-bold uppercase tracking-wider text-[#54202e] hover:bg-[#54202e]/10"
            >
              Create Account
            </Link>
            <button type="button" onClick={hide} className="shrink-0 px-2 text-center text-sm text-[#805B58] underline underline-offset-2 hover:text-[#45232a]">
              Not now
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SignInPrompt;
