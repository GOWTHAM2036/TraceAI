"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { syncServerSessionCookie } from "@/lib/auth-client";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [checkingRecovery, setCheckingRecovery] = useState(() =>
    Boolean(getSupabaseBrowserClient())
  );
  const [hasRecoverySession, setHasRecoverySession] = useState(false);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let active = true;

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!active) return;
        if (
          (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") &&
          session
        ) {
          setHasRecoverySession(true);
          setCheckingRecovery(false);
        }
      }
    );

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (typeof window !== "undefined") {
        const searchParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(
          window.location.hash.replace(/^#/, "")
        );
        const urlError =
          searchParams.get("error_description") ||
          hashParams.get("error_description") ||
          searchParams.get("error") ||
          hashParams.get("error");
        if (urlError) {
          setError(urlError);
          setCheckingRecovery(false);
          return;
        }
      }
      if (data.session) {
        setHasRecoverySession(true);
      }
      setCheckingRecovery(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Authentication is not configured.");
      return;
    }

    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session) {
        await syncServerSessionCookie(sessionData.session.access_token);
      }
      setSuccess(true);
      window.setTimeout(() => {
        router.replace("/dashboard");
      }, 1200);
    } catch {
      setError("Unable to update password. Please request a new reset link.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      title="Set a new password"
      subtitle="Choose a strong password for your TraceAI account."
    >
      {checkingRecovery ? (
        <div className="flex items-center gap-2.5 py-8 text-sm text-[#71717A]">
          <Loader2
            className="h-4 w-4 animate-spin text-[#4F46E5]"
            aria-hidden="true"
          />
          <span>Verifying reset link...</span>
        </div>
      ) : success ? (
        <div className="space-y-3 rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-xs">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-sm font-semibold text-[#18181B]">
                Password updated
              </h2>
              <p className="mt-1 text-xs text-[#71717A]">
                Redirecting you to your dashboard...
              </p>
            </div>
          </div>
        </div>
      ) : !hasRecoverySession ? (
        <div className="space-y-4 rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-xs">
          <div className="flex items-start gap-2.5 text-xs text-red-700">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              {error ??
                "Your password reset link is invalid or has expired. Please request a new one."}
            </span>
          </div>
          <Link
            href="/forgot-password"
            className="flex w-full items-center justify-center rounded-lg bg-[#18181B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
          >
            Request new reset link
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="new-password"
              className="block text-xs font-medium text-[#18181B]"
            >
              New password
            </label>
            <div className="relative mt-1.5">
              <input
                id="new-password"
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

          <div>
            <label
              htmlFor="confirm-password"
              className="block text-xs font-medium text-[#18181B]"
            >
              Confirm password
            </label>
            <input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your new password"
              className="mt-1.5 block w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#18181B] placeholder:text-zinc-400 focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#18181B] px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-zinc-800 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Updating password...</span>
              </>
            ) : (
              <span>Update password</span>
            )}
          </button>

          <p className="pt-2 text-center text-xs text-[#71717A]">
            <Link
              href="/login"
              className="font-medium text-[#4F46E5] transition-colors hover:text-[#4338CA]"
            >
              Return to sign in
            </Link>
          </p>
        </form>
      )}
    </AuthSplitLayout>
  );
}
