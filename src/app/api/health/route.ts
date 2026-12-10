import { NextResponse } from "next/server";
import { getServerEnv, isGeminiConfigured, isSupabaseConfigured } from "@/lib/env";
import type { ServiceHealth } from "@/types/traceai";

export async function GET() {
  const { geminiModel } = getServerEnv();

  const health: ServiceHealth = {
    ok: true,
    environment: process.env.NODE_ENV ?? "development",
    services: {
      supabase: {
        configured: isSupabaseConfigured(),
      },
      gemini: {
        configured: isGeminiConfigured(),
        model: geminiModel,
      },
    },
    timestamp: new Date().toISOString(),
  };

  return NextResponse.json(health, { status: 200 });
}
