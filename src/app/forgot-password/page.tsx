"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError("Authentication is not configured.");
      return;
    }

    setLoading(true);
    try {
      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        trimmedEmail,
        {
          redirectTo: origin ? `${origin}/reset-password` : undefined,
        }
      );

      if (resetError) {
        setError(resetError.message);
        return;
      }

      setSent(true);
    } catch {
      setError("Unable to send reset instructions. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      title="Reset your password"
      subtitle="Enter your email address and we'll send you a password reset link."
    >
      {sent ? (
        <div className="space-y-4 rounded-xl border border-[#E4E4E7] bg-white p-5 shadow-xs">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-sm font-semibold text-[#18181B]">
                Reset link sent
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
                If an account exists for{" "}
                <span className="font-medium text-[#18181B]">{email}</span>,
                you will receive a password reset link shortly.
              </p>
            </div>
          </div>
          <Link
            href="/login"
            className="flex w-full items-center justify-center rounded-lg bg-[#18181B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-zinc-800"
          >
            Back to sign in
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
              htmlFor="forgot-email"
              className="block text-xs font-medium text-[#18181B]"
            >
              Email address
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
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
                <span>Sending link...</span>
              </>
            ) : (
              <span>Send reset link</span>
            )}
          </button>

          <p className="pt-2 text-center text-xs text-[#71717A]">
            Remembered your password?{" "}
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
