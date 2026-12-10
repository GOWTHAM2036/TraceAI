import type { User } from "@supabase/supabase-js";
import { createClient } from "@supabase/supabase-js";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";

export const AUTH_COOKIE_NAME = "traceai-access-token";

function parseCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      const raw = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }
  return null;
}

export function extractAccessToken(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  const cookieToken = parseCookieValue(
    request.headers.get("cookie"),
    AUTH_COOKIE_NAME
  );
  return cookieToken || null;
}

export async function getAuthenticatedUser(
  request: Request
): Promise<{ user: User | null; configured: boolean }> {
  if (!isSupabaseConfigured()) {
    return { user: null, configured: false };
  }

  const token = extractAccessToken(request);
  if (!token) {
    return { user: null, configured: true };
  }

  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();
  const authClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  try {
    const { data, error } = await authClient.auth.getUser(token);
    if (error || !data.user) {
      return { user: null, configured: true };
    }
    return { user: data.user, configured: true };
  } catch {
    return { user: null, configured: true };
  }
}
