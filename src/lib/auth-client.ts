import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export async function syncServerSessionCookie(accessToken: string | null): Promise<boolean> {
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
