import { isGeminiConfigured, isSupabaseConfigured } from "@/lib/env";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export default function DashboardPage() {
  const supabaseReady = isSupabaseConfigured();
  const geminiReady = isGeminiConfigured();

  return (
    <DashboardClient
      supabaseReady={supabaseReady}
      geminiReady={geminiReady}
    />
  );
}
