import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const PRODUCTION_FALLBACK_URL = "https://traceai-smoky.vercel.app";

export function sanitizeRedirectPath(
  rawPath: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!rawPath) return fallback;
  const trimmed = rawPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    trimmed.includes("://")
  ) {
    return fallback;
  }
  return trimmed;
}

export function getAppOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (typeof window !== "undefined" && window.location?.origin) {
    // On preview or localhost, preserve current origin; on production, prefer configured URL if matching host
    return window.location.origin;
  }
  return configured || PRODUCTION_FALLBACK_URL;
}

export function getAuthCallbackUrl(nextPath = "/dashboard"): string {
  const safeNext = sanitizeRedirectPath(nextPath, "/dashboard");
  const origin = getAppOrigin();
  return `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
}

export async function syncServerSessionCookie(
  accessToken: string | null
): Promise<boolean> {
  try {
    if (accessToken) {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken }),
      });
      return res.ok;
    } else {
      const res = await fetch("/api/auth/session", { method: "DELETE" });
      return res.ok;
    }
  } catch {
    return false;
  }
}

export async function signInWithGoogle(
  nextPath = "/dashboard"
): Promise<{ error: string | null }> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return {
      error:
        "Authentication is not configured. Please check Supabase environment variables.",
    };
  }

  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: getAuthCallbackUrl(nextPath),
        scopes: "openid email profile",
        queryParams: {
          prompt: "select_account",
        },
      },
    });

    if (error) {
      return { error: formatSupabaseAuthError(error).message };
    }

    return { error: null };
  } catch {
    return {
      error: "Unable to start Google sign-in right now. Please try again.",
    };
  }
}

export async function signOutUser(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  await syncServerSessionCookie(null);
}

export interface FormattedAuthError {
  message: string;
  isRateLimit: boolean;
  retryAfterSeconds?: number;
}

export function formatSupabaseAuthError(err: {
  message?: string;
  status?: number;
  code?: string;
}): FormattedAuthError {
  const raw = err.message ?? "Authentication request failed.";
  const lower = raw.toLowerCase();
  const isRateLimit =
    err.status === 429 ||
    err.code === "over_email_send_rate_limit" ||
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("only request this after");

  if (isRateLimit) {
    const secMatch = lower.match(/after\s+(\d+)\s+second/);
    const retryAfterSeconds = secMatch ? Number(secMatch[1]) : 60;
    return {
      message:
        "Verification email rate limit reached. Supabase limits outgoing emails per hour on the default mail server — please wait before requesting another email, or check your spam folder.",
      isRateLimit: true,
      retryAfterSeconds,
    };
  }

  return {
    message: raw,
    isRateLimit: false,
  };
}
