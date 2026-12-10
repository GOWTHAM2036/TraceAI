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

export async function signOutUser(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  await syncServerSessionCookie(null);
}
