import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export async function syncServerSessionCookie(accessToken: string | null): Promise<void> {
  try {
    if (accessToken) {
      await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken }),
      });
    } else {
      await fetch("/api/auth/session", { method: "DELETE" });
    }
  } catch {
    // Best-effort cookie sync
  }
}

export async function signOutUser(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  await syncServerSessionCookie(null);
}
