"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";
import {
  formatSupabaseAuthError,
  getAuthCallbackUrl,
  sanitizeRedirectPath,
  signInWithGoogle,
  syncServerSessionCookie,
} from "@/lib/auth-client";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = sanitizeRedirectPath(
    searchParams.get("redirect"),
    "/dashboard"
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(() => {
    const raw =
      searchParams.get("error_description") || searchParams.get("error");
    if (!raw) return null;
    if (raw === "access_denied") {
      return "Google sign-in was cancelled. You can try again or sign in with your email and password.";
    }
    return raw;
  });
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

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
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);
  const [checkingSession, setCheckingSession] = useState(() =>
    Boolean(getSupabaseBrowserClient())
  );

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
        router.replace(redirectTarget);
        return;
      }
      if (typeof window !== "undefined" && window.location.hash) {
        const hp = new URLSearchParams(window.location.hash.replace(/^#/, ""));
        const hashErr = hp.get("error_description") || hp.get("error");
        if (hashErr) setError(hashErr);
      }
      setCheckingSession(false);
    });

    return () => {
      active = false;
    };
  }, [redirectTarget, router]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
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
    setUnverifiedEmail(null);
    setResendNotice(null);
    try {
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

      if (signInError) {
        if (signInError.message.toLowerCase().includes("email not confirmed")) {
          setUnverifiedEmail(trimmedEmail);
          setError(
            "Your email address is not verified yet. Check your inbox or request a new verification link."
          );
        } else {
          setError(formatSupabaseAuthError(signInError).message);
        }
        return;
      }

      if (data.session) {
        await syncServerSessionCookie(data.session.access_token);
      }

      router.replace(redirectTarget);
    } catch {
      setError("Unable to sign in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setUnverifiedEmail(null);
    setResendNotice(null);
    setGoogleLoading(true);
    const { error: googleError } = await signInWithGoogle(redirectTarget);
    if (googleError) {
      setError(googleError);
      setGoogleLoading(false);
    }
  };

  const handleResendFromLogin = async () => {
    if (!unverifiedEmail || resendCooldown > 0) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    setResending(true);
    setResendNotice(null);
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: unverifiedEmail,
        options: {
          emailRedirectTo: getAuthCallbackUrl("/dashboard"),
        },
      });
      if (resendError) {
        const formatted = formatSupabaseAuthError(resendError);
        setError(formatted.message);
        setResendNotice(null);
        if (formatted.retryAfterSeconds) {
          setResendCooldown(formatted.retryAfterSeconds);
        }
      } else {
        setResendNotice(
          "Verification email sent. Please check your inbox and spam folder."
        );
        setResendCooldown(60);
      }
    } catch {
      setResendNotice(null);
      setError("Unable to resend verification email. Please try again.");
    } finally {
      setResending(false);
    }
  };

  if (checkingSession) {
    return (
      <div className="flex items-center gap-2.5 py-8 text-sm text-[#71717A]">
        <Loader2 className="h-4 w-4 animate-spin text-[#4F46E5]" aria-hidden="true" />
        <span>Checking session...</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error ? (
        <div
          role="alert"
          className="space-y-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          {unverifiedEmail ? (
            <div className="pl-6">
              <button
                type="button"
                onClick={() => void handleResendFromLogin()}
                disabled={resending || resendCooldown > 0}
                className="font-medium text-red-800 underline underline-offset-2 hover:text-red-950 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {resending
                  ? "Sending..."
                  : resendCooldown > 0
                    ? `Resend available in ${resendCooldown}s`
                    : "Resend verification email"}
              </button>
            </div>
          ) : null}
          {resendNotice ? (
            <p className="pl-6 font-medium text-[#059669]">{resendNotice}</p>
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
          htmlFor="login-email"
          className="block text-xs font-medium text-[#18181B]"
        >
          Email address
        </label>
        <input
          id="login-email"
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
        <div className="flex items-center justify-between">
          <label
            htmlFor="login-password"
            className="block text-xs font-medium text-[#18181B]"
          >
            Password
          </label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-[#4F46E5] transition-colors hover:text-[#4338CA]"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative mt-1.5">
          <input
            id="login-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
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
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18181B] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Signing in...</span>
          </>
        ) : (
          <span>Sign in</span>
        )}
      </button>

      <p className="pt-2 text-center text-xs text-[#71717A]">
        Don&apos;t have an account?{" "}
        <Link
          href="/signup"
          className="font-medium text-[#4F46E5] transition-colors hover:text-[#4338CA]"
        >
          Create an account
        </Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <AuthSplitLayout
      title="Welcome back"
      subtitle="Sign in to access your TraceAI dashboard and active investigations."
    >
      <Suspense
        fallback={
          <div className="flex items-center gap-2.5 py-8 text-sm text-[#71717A]">
            <Loader2
              className="h-4 w-4 animate-spin text-[#4F46E5]"
              aria-hidden="true"
            />
            <span>Loading...</span>
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </AuthSplitLayout>
  );
}
