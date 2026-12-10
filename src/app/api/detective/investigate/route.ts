import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { isGeminiConfigured } from "@/lib/env";
import {
  runSemanticMatchAnalysis,
  type MatchCandidateInput,
} from "@/lib/gemini/client";
import {
  shortlistOppositeCandidates,
  type ReportMatchRow,
} from "@/lib/matching";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  ApiResponse,
  InvestigationCandidate,
  InvestigationResult,
} from "@/types/traceai";

interface InvestigateRequestBody {
  query?: string;
  targetReportId?: string;
  candidates?: MatchCandidateInput[];
}

export async function GET(request: Request) {
  const { user, configured } = await getAuthenticatedUser(request);
  if (configured && !user) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "UNAUTHORIZED", message: "Authentication is required." },
      },
      { status: 401 }
    );
  }

  const supabase = createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ success: true, data: [] } satisfies ApiResponse<
      InvestigationResult[]
    >);
  }

  try {
    const { data, error } = await supabase
      .from("investigations")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(15);

    if (error) {
      return NextResponse.json({
        success: true,
        data: [],
      } satisfies ApiResponse<InvestigationResult[]>);
    }

    const history: InvestigationResult[] = (data ?? []).map((row) => ({
      id: row.id as string,
      targetReportId: (row.target_report_id as string) ?? undefined,
      querySummary: row.query_summary as string,
      summary: row.summary as string,
      candidates: Array.isArray(row.candidates)
        ? (row.candidates as InvestigationCandidate[])
        : [],
      recommendedNextSteps: Array.isArray(row.recommended_next_steps)
        ? (row.recommended_next_steps as string[])
        : [],
      modelUsed: row.model_used as string,
      createdAt: row.created_at as string,
    }));

    return NextResponse.json({
      success: true,
      data: history,
    } satisfies ApiResponse<InvestigationResult[]>);
  } catch {
    return NextResponse.json({
      success: true,
      data: [],
    } satisfies ApiResponse<InvestigationResult[]>);
  }
}

export async function POST(request: Request) {
  const { user, configured } = await getAuthenticatedUser(request);
  if (configured && !user) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "UNAUTHORIZED", message: "Authentication is required." },
      },
      { status: 401 }
    );
  }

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

  const stagesExecuted: string[] = [];
  let candidates: MatchCandidateInput[] = Array.isArray(payload.candidates)
    ? payload.candidates
    : [];
  let targetReportType: "lost" | "found" | undefined;

  const supabase = createSupabaseServerClient();

  if (candidates.length === 0 && supabase) {
    try {
      const { data } = await supabase
        .from("reports")
        .select(
          "id, report_type, title, description, category, color, brand, distinctive_features, location_area, location_landmark, occurred_at, status"
        )
        .in("status", ["open", "investigating", "matched"])
        .order("created_at", { ascending: false })
        .limit(40);

      if (Array.isArray(data) && data.length > 0) {
        stagesExecuted.push(
          `Loaded ${data.length} active reports from Supabase`
        );

        const rows = data as ReportMatchRow[];
        let targetRow = payload.targetReportId
          ? rows.find((r) => r.id === payload.targetReportId)
          : undefined;

        if (payload.targetReportId && !targetRow) {
          const { data: fetchedTarget } = await supabase
            .from("reports")
            .select(
              "id, report_type, title, description, category, color, brand, distinctive_features, location_area, location_landmark, occurred_at, status"
            )
            .eq("id", payload.targetReportId)
            .maybeSingle();
          if (fetchedTarget) {
            targetRow = fetchedTarget as ReportMatchRow;
          }
        }

        if (targetRow) {
          targetReportType = targetRow.report_type;
          const shortlisted = shortlistOppositeCandidates(targetRow, rows, 8);
          if (shortlisted.length > 0) {
            candidates = shortlisted.map((s) => ({
              id: s.row.id,
              reportType: s.row.report_type,
              title: s.row.title,
              description: s.row.description,
              category: s.row.category,
              color: s.row.color ?? undefined,
              brand: s.row.brand ?? undefined,
              distinctiveFeatures: s.row.distinctive_features ?? [],
              locationArea: s.row.location_area,
              locationLandmark: s.row.location_landmark ?? undefined,
              occurredAt: s.row.occurred_at,
            }));
            stagesExecuted.push(
              `Shortlisted ${candidates.length} opposite-type candidates by category, location & attributes`
            );
          }
        }

        if (candidates.length === 0) {
          candidates = rows
            .filter((row) => row.id !== payload.targetReportId)
            .slice(0, 12)
            .map((row) => ({
              id: row.id,
              reportType: row.report_type,
              title: row.title,
              description: row.description,
              category: row.category,
              color: row.color ?? undefined,
              brand: row.brand ?? undefined,
              distinctiveFeatures: row.distinctive_features ?? [],
              locationArea: row.location_area,
              locationLandmark: row.location_landmark ?? undefined,
              occurredAt: row.occurred_at,
            }));
          stagesExecuted.push(
            `Selected ${candidates.length} active reports for semantic comparison`
          );
        }
      }
    } catch {
      stagesExecuted.push("Database lookup skipped (temporarily unreachable)");
    }
  } else if (candidates.length > 0) {
    stagesExecuted.push(
      `Using ${candidates.length} manually provided comparison candidate(s)`
    );
  }

  try {
    const analysis = await runSemanticMatchAnalysis(query, candidates);
    stagesExecuted.push(
      `Executed Gemini semantic reasoning (${analysis.model})`
    );

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    if (supabase) {
      try {
        await supabase.from("investigations").insert({
          id,
          target_report_id: payload.targetReportId ?? null,
          query_summary: query,
          summary: analysis.summary,
          candidates: analysis.candidates,
          recommended_next_steps: analysis.recommendedNextSteps,
          model_used: analysis.model,
          created_at: createdAt,
        });
        stagesExecuted.push("Persisted investigation record to Supabase");
      } catch {
        // Non-fatal if persistence fails
      }
    }

    const result: InvestigationResult = {
      id,
      targetReportId: payload.targetReportId,
      targetReportType,
      querySummary: query,
      summary: analysis.summary,
      candidates: analysis.candidates,
      recommendedNextSteps: analysis.recommendedNextSteps,
      modelUsed: analysis.model,
      createdAt,
      stagesExecuted,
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
