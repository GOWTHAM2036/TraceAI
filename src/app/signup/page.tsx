"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import {
  formatSupabaseAuthError,
  getAuthCallbackUrl,
  signInWithGoogle,
  syncServerSessionCookie,
} from "@/lib/auth-client";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(
    null
  );
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [existingAccountEmail, setExistingAccountEmail] = useState<
    string | null
  >(null);
  const [checkingSession, setCheckingSession] = useState(() =>
    Boolean(getSupabaseBrowserClient())
  );

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setGoogleLoading(false);
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return;
    }

    let active = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      if (data.session) {
        await syncServerSessionCookie(data.session.access_token);
        router.replace("/dashboard");
        return;
      }
      setCheckingSession(false);
    });

    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError(
        "Authentication is not configured. Please check Supabase environment variables."
      );
      return;
    }

    setLoading(true);
    setExistingAccountEmail(null);
    setResendMessage(null);
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            full_name: trimmedName,
          },
          emailRedirectTo: getAuthCallbackUrl("/dashboard"),
        },
      });

      if (signUpError) {
        const formatted = formatSupabaseAuthError(signUpError);
        setError(formatted.message);
        if (formatted.retryAfterSeconds) {
          setResendCooldown(formatted.retryAfterSeconds);
        }
        return;
      }

      if (data.session) {
        await syncServerSessionCookie(data.session.access_token);
        router.replace("/dashboard");
        return;
      }

      // When an email already exists and is verified, Supabase returns identities: []
      // and does NOT send a confirmation email.
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setExistingAccountEmail(trimmedEmail);
        setError(
          "An account with this email is already registered and verified. Please sign in or reset your password."
        );
        return;
      }

      // Email confirmation required and dispatched
      setVerificationEmail(trimmedEmail);
      setResendCooldown(60);
    } catch {
      setError("Unable to create your account right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setExistingAccountEmail(null);
    setResendMessage(null);
    setGoogleLoading(true);
    const { error: googleError } = await signInWithGoogle("/dashboard");
    if (googleError) {
      setError(googleError);
      setGoogleLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!verificationEmail || resendCooldown > 0) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setResending(true);
    setResendMessage(null);
    setError(null);
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: verificationEmail,
        options: {
          emailRedirectTo: getAuthCallbackUrl("/dashboard"),
        },
      });
      if (resendError) {
        const formatted = formatSupabaseAuthError(resendError);
        setError(formatted.message);
        setResendMessage(null);
        if (formatted.retryAfterSeconds) {
          setResendCooldown(formatted.retryAfterSeconds);
        }
      } else {
        setResendMessage(
          "Verification email sent. Please check your inbox and spam folder."
        );
        setResendCooldown(60);
      }
    } catch {
      setResendMessage(null);
      setError("Unable to resend verification email. Please try again.");
    } finally {
      setResending(false);
    }
  };

  if (checkingSession) {
    return (
      <AuthSplitLayout
        title="Create your account"
        subtitle="Start reporting and investigating lost or found items with TraceAI."
      >
        <div className="flex items-center gap-2.5 py-8 text-sm text-[#71717A]">
          <Loader2
            className="h-4 w-4 animate-spin text-[#4F46E5]"
            aria-hidden="true"
          />
          <span>Checking session...</span>
        </div>
      </AuthSplitLayout>
    );
  }

  return (
    <AuthSplitLayout
      title="Create your account"
      subtitle="Start reporting and investigating lost or found items with TraceAI."
    >
      {verificationEmail ? (
        <div className="space-y-4 rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-xs">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-sm font-semibold text-[#18181B]">
                Verify your email address
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
                We sent a confirmation link to{" "}
                <span className="font-medium text-[#18181B]">
                  {verificationEmail}
                </span>
                . Open the link to activate your account and access your
                dashboard.
              </p>
            </div>
          </div>

          {error ? (
            <p className="text-xs text-red-600">{error}</p>
          ) : null}
          {resendMessage ? (
            <p className="text-xs text-[#059669]">{resendMessage}</p>
          ) : null}

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleResendVerification()}
              disabled={resending || resendCooldown > 0}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E4E4E7] bg-white px-4 py-2 text-xs font-medium text-[#18181B] transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {resending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              <span>
                {resendCooldown > 0
                  ? `Resend available in ${resendCooldown}s`
                  : "Resend verification email"}
              </span>
            </button>
            <Link
              href="/login"
              className="flex w-full items-center justify-center rounded-lg bg-[#18181B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
            >
              Return to sign in
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error ? (
            <div
              role="alert"
              className="space-y-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
              {existingAccountEmail ? (
                <div className="flex items-center gap-3 pl-6">
                  <Link
                    href="/login"
                    className="font-medium text-red-800 underline underline-offset-2 hover:text-red-950"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/forgot-password"
                    className="font-medium text-red-800 underline underline-offset-2 hover:text-red-950"
                  >
                    Reset password
                  </Link>
                </div>
              ) : null}
            </div>
          ) : null}

          <GoogleAuthButton
            onClick={() => void handleGoogleSignIn()}
            loading={googleLoading}
            disabled={loading}
          />

          <div className="relative flex items-center py-1">
            <div className="grow border-t border-[#E4E4E7]" />
            <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
              or continue with email
            </span>
            <div className="grow border-t border-[#E4E4E7]" />
          </div>

          <div>
            <label
              htmlFor="signup-name"
              className="block text-xs font-medium text-[#18181B]"
            >
              Full name
            </label>
            <input
              id="signup-name"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Alex Rivera"
              className="mt-1.5 block w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#18181B] placeholder:text-zinc-400 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="signup-email"
              className="block text-xs font-medium text-[#18181B]"
            >
              Email address
            </label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 block w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#18181B] placeholder:text-zinc-400 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="signup-password"
              className="block text-xs font-medium text-[#18181B]"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="block w-full rounded-lg border border-[#E4E4E7] bg-white py-2 pr-10 pl-3 text-sm text-[#18181B] placeholder:text-zinc-400 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-[#71717A] hover:text-[#18181B]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#4F46E5] px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#4338CA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Creating account...</span>
              </>
            ) : (
              <span>Create account</span>
            )}
          </button>

          <p className="pt-2 text-center text-xs text-[#71717A]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-[#4F46E5] transition-colors hover:text-[#4338CA]"
            >
              Sign in
            </Link>
          </p>
        </form>
      )}
    </AuthSplitLayout>
  );
}
