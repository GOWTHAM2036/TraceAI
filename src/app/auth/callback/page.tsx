"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { EmailOtpType } from "@supabase/supabase-js";
import { AlertCircle, Loader2 } from "lucide-react";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import {
  sanitizeRedirectPath,
  syncServerSessionCookie,
} from "@/lib/auth-client";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const VALID_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function completeAuthCallback() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        if (active) {
          setError("Authentication is not configured.");
        }
        return;
      }

      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(
        window.location.hash.replace(/^#/, "")
      );

      const urlErrorCode =
        searchParams.get("error") ?? hashParams.get("error");
      const urlError =
        searchParams.get("error_description") ??
        hashParams.get("error_description") ??
        urlErrorCode;

      const rawType = searchParams.get("type") ?? hashParams.get("type");
      const tokenHash = searchParams.get("token_hash");

      if (urlError) {
        if (active) {
          const lower = urlError.toLowerCase();
          if (
            urlErrorCode === "access_denied" ||
            lower.includes("cancel") ||
            lower.includes("denied")
          ) {
            setError(
              "Google sign-in was cancelled. You can try again or sign in with your email and password."
            );
          } else if (
            tokenHash ||
            (rawType && VALID_OTP_TYPES.has(rawType as EmailOtpType))
          ) {
            setError(
              `${urlError}. Please request a new verification or reset link.`
            );
          } else {
            setError(`${urlError}. Please try signing in again.`);
          }
        }
        return;
      }

      const code = searchParams.get("code");
      const nextPath = sanitizeRedirectPath(
        searchParams.get("next"),
        rawType === "recovery" ? "/reset-password" : "/dashboard"
      );

      try {
        const isOtpFlow = Boolean(
          tokenHash && rawType && VALID_OTP_TYPES.has(rawType as EmailOtpType)
        );

        let initialSession = null;
        if (isOtpFlow && tokenHash && rawType) {
          const { error: verifyError } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: rawType as EmailOtpType,
          });
          if (verifyError) {
            if (active) {
              setError(
                verifyError.message ||
                  "This verification link is invalid or has expired."
              );
            }
            return;
          }
        } else {
          const {
            data: { session: existingSession },
            error: initialSessionError,
          } = await supabase.auth.getSession();

          initialSession = existingSession;

          if (!initialSession) {
            if (initialSessionError) {
              if (active) {
                setError(
                  initialSessionError.message ||
                    "Could not complete authentication. Please try signing in again."
                );
              }
              return;
            }

            if (code) {
              const { error: exchangeError } =
                await supabase.auth.exchangeCodeForSession(code);
              if (exchangeError) {
                if (active) {
                  setError(
                    exchangeError.message ||
                      "This sign-in link is invalid or has expired."
                  );
                }
                return;
              }
            }
          }
        }

        const {
          data: { session },
          error: sessionError,
        } = initialSession
          ? { data: { session: initialSession }, error: null }
          : await supabase.auth.getSession();

        if (sessionError || !session?.access_token) {
          if (active) {
            setError(
              "Could not verify your session. The link may have expired or already been used."
            );
          }
          return;
        }

        const synced = await syncServerSessionCookie(session.access_token);
        if (!synced) {
          if (active) {
            setError(
              "Your email was verified, but we could not establish a server session. Please log in."
            );
          }
          return;
        }

        const destination =
          rawType === "recovery" ? "/reset-password" : nextPath;
        router.replace(destination);
      } catch {
        if (active) {
          setError("Unable to complete authentication. Please try logging in.");
        }
      }
    }

    void completeAuthCallback();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <AuthSplitLayout
      title={error ? "Authentication issue" : "Completing sign-in"}
      subtitle={
        error
          ? "We could not complete your authentication request."
          : "Verifying your credentials and establishing a secure session."
      }
    >
      {error ? (
        <div className="space-y-5">
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Link
              href="/login"
              className="inline-flex flex-1 items-center justify-center rounded-lg bg-[#4F46E5] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#4338CA]"
            >
              Go to Log In
            </Link>
            <Link
              href="/signup"
              className="inline-flex flex-1 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white px-4 py-2.5 text-sm font-medium text-[#18181B] transition-colors hover:bg-zinc-50"
            >
              Create Account
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 rounded-lg border border-[#E4E4E7] bg-white px-4 py-4 text-sm text-[#71717A]">
          <Loader2
            className="h-4 w-4 animate-spin text-[#4F46E5]"
            aria-hidden="true"
          />
          <span>Securing your session...</span>
        </div>
      )}
    </AuthSplitLayout>
  );
}
