import { NextResponse } from "next/server";
import { isGeminiConfigured } from "@/lib/env";
import {
  runSemanticMatchAnalysis,
  type MatchCandidateInput,
} from "@/lib/gemini/client";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ApiResponse, InvestigationResult } from "@/types/traceai";

interface InvestigateRequestBody {
  query?: string;
  targetReportId?: string;
  candidates?: MatchCandidateInput[];
}

export async function POST(request: Request) {
  if (!isGeminiConfigured()) {
    const body: ApiResponse<null> = {
      success: false,
      error: {
        code: "GEMINI_NOT_CONFIGURED",
        message:
          "GEMINI_API_KEY is not configured on the server. Add it to .env.local to enable AI Detective investigations.",
      },
    };
    return NextResponse.json(body, { status: 503 });
  }

  let payload: InvestigateRequestBody;
  try {
    payload = (await request.json()) as InvestigateRequestBody;
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: { code: "INVALID_JSON", message: "Request body must be valid JSON." },
      },
      { status: 400 }
    );
  }

  const query = payload.query?.trim();
  if (!query) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Provide an item description or investigation query.",
        },
      },
      { status: 400 }
    );
  }

  let candidates: MatchCandidateInput[] = Array.isArray(payload.candidates)
    ? payload.candidates
    : [];

  // If no explicit candidates were passed, attempt to load open reports from Supabase.
  if (candidates.length === 0) {
    const supabase = createSupabaseServerClient();
    if (supabase) {
      try {
        const { data } = await supabase
          .from("reports")
          .select(
            "id, report_type, title, description, category, color, brand, distinctive_features, location_area, location_landmark, occurred_at"
          )
          .eq("status", "open")
          .order("created_at", { ascending: false })
          .limit(20);

        if (Array.isArray(data)) {
          candidates = data
            .filter((row) => row.id !== payload.targetReportId)
            .map((row) => ({
              id: row.id as string,
              reportType: row.report_type as "lost" | "found",
              title: row.title as string,
              description: row.description as string,
              category: (row.category as string) ?? undefined,
              color: (row.color as string) ?? undefined,
              brand: (row.brand as string) ?? undefined,
              distinctiveFeatures: Array.isArray(row.distinctive_features)
                ? (row.distinctive_features as string[])
                : [],
              locationArea: (row.location_area as string) ?? undefined,
              locationLandmark: (row.location_landmark as string) ?? undefined,
              occurredAt: (row.occurred_at as string) ?? undefined,
            }));
        }
      } catch {
        // Proceed with empty candidates if database is temporarily unreachable.
      }
    }
  }

  try {
    const analysis = await runSemanticMatchAnalysis(query, candidates);

    const result: InvestigationResult = {
      id: crypto.randomUUID(),
      targetReportId: payload.targetReportId,
      querySummary: query,
      summary: analysis.summary,
      candidates: analysis.candidates,
      recommendedNextSteps: analysis.recommendedNextSteps,
      modelUsed: analysis.model,
      createdAt: new Date().toISOString(),
    };

    return NextResponse.json({ success: true, data: result }, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to run Gemini investigation.";
    return NextResponse.json(
      {
        success: false,
        error: { code: "GEMINI_ERROR", message },
      },
      { status: 500 }
    );
  }
}
