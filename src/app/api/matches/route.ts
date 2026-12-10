import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import {
  mapDbMatchRow,
  runAutomaticMatchingForReport,
  type ReportMatchRow,
} from "@/lib/matching";
import { maskContact } from "@/lib/privacy";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  EnrichedPotentialMatch,
  ItemCategory,
  MatchReportSummary,
  MatchStatus,
  ReportStatus,
  ReportType,
} from "@/types/traceai";

interface DbReportBrief {
  id: string;
  report_type: ReportType;
  title: string;
  description: string;
  category: ItemCategory;
  color: string | null;
  brand: string | null;
  distinctive_features: string[] | null;
  location_area: string;
  location_landmark: string | null;
  occurred_at: string;
  image_urls: string[] | null;
  status: ReportStatus;
  handover_location: string | null;
  reporter_contact: string | null;
}

function toMatchReportSummary(row: DbReportBrief): MatchReportSummary {
  return {
    id: row.id,
    reportType: row.report_type,
    title: row.title,
    description: row.description,
    category: row.category,
    color: row.color ?? undefined,
    brand: row.brand ?? undefined,
    distinctiveFeatures: row.distinctive_features ?? [],
    location: {
      area: row.location_area,
      buildingOrLandmark: row.location_landmark ?? undefined,
    },
    occurredAt: row.occurred_at,
    imageUrls: row.image_urls ?? [],
    status: row.status,
    handoverLocation: row.handover_location ?? undefined,
    maskedContact: maskContact(row.reporter_contact),
  };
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
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "SUPABASE_NOT_CONFIGURED",
          message: "Supabase is not configured.",
        },
      },
      { status: 503 }
    );
  }

  try {
    const { data: matchRows, error: matchErr } = await supabase
      .from("potential_matches")
      .select("*")
      .order("score", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50);

    if (matchErr) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "DATABASE_ERROR", message: matchErr.message },
        },
        { status: 500 }
      );
    }

    const rows = matchRows ?? [];
    if (rows.length === 0) {
      return NextResponse.json({ success: true, data: [] });
    }

    const reportIds = Array.from(
      new Set(
        rows.flatMap((r) => [r.lost_item_id as string, r.found_item_id as string])
      )
    );

    const { data: reportRows } = await supabase
      .from("reports")
      .select(
        "id, report_type, title, description, category, color, brand, distinctive_features, location_area, location_landmark, occurred_at, image_urls, status, handover_location, reporter_contact"
      )
      .in("id", reportIds);

    const reportMap = new Map<string, MatchReportSummary>();
    for (const r of (reportRows ?? []) as DbReportBrief[]) {
      reportMap.set(r.id, toMatchReportSummary(r));
    }

    const enriched: EnrichedPotentialMatch[] = rows.map((row) => {
      const base = mapDbMatchRow(row);
      return {
        ...base,
        lostItem: reportMap.get(base.lostItemId),
        foundItem: reportMap.get(base.foundItemId),
      };
    });

    return NextResponse.json({ success: true, data: enriched });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "DATABASE_ERROR",
          message: err instanceof Error ? err.message : "Failed to load matches.",
        },
      },
      { status: 500 }
    );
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

  const supabase = createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "SUPABASE_NOT_CONFIGURED",
          message: "Supabase is not configured.",
        },
      },
      { status: 503 }
    );
  }

  let body: { reportId?: string };
  try {
    body = (await request.json()) as { reportId?: string };
  } catch {
    body = {};
  }

  if (!body.reportId?.trim()) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "reportId is required to run automatic matching.",
        },
      },
      { status: 400 }
    );
  }

  try {
    const { data: report, error } = await supabase
      .from("reports")
      .select(
        "id, report_type, title, description, category, color, brand, distinctive_features, location_area, location_landmark, occurred_at, status"
      )
      .eq("id", body.reportId.trim())
      .single();

    if (error || !report) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "NOT_FOUND", message: "Report not found." },
        },
        { status: 404 }
      );
    }

    const result = await runAutomaticMatchingForReport(
      supabase,
      report as ReportMatchRow
    );

    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "MATCHING_ERROR",
          message:
            err instanceof Error ? err.message : "Failed to run matching.",
        },
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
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
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "SUPABASE_NOT_CONFIGURED",
          message: "Supabase is not configured.",
        },
      },
      { status: 503 }
    );
  }

  let body: {
    matchId?: string;
    status?: MatchStatus;
    humanConfirmed?: boolean;
  };
  try {
    body = (await request.json()) as {
      matchId?: string;
      status?: MatchStatus;
      humanConfirmed?: boolean;
    };
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: { code: "INVALID_JSON", message: "Invalid JSON body." },
      },
      { status: 400 }
    );
  }

  if (
    !body.matchId?.trim() ||
    !body.status ||
    !["pending_review", "confirmed", "dismissed"].includes(body.status)
  ) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Valid matchId and status are required.",
        },
      },
      { status: 400 }
    );
  }

  if (body.status === "confirmed" && body.humanConfirmed !== true) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "HUMAN_CONFIRMATION_REQUIRED",
          message:
            "Confirming a match requires explicit human confirmation or ownership verification.",
        },
      },
      { status: 400 }
    );
  }

  try {
    const { data: matchRecord } = await supabase
      .from("potential_matches")
      .select("id, lost_item_id, found_item_id")
      .eq("id", body.matchId.trim())
      .maybeSingle();

    if (!matchRecord) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "NOT_FOUND", message: "Match record not found." },
        },
        { status: 404 }
      );
    }

    if (user) {
      const { data: linkedReports } = await supabase
        .from("reports")
        .select("id, user_id")
        .in("id", [matchRecord.lost_item_id, matchRecord.found_item_id]);

      const ownerIds = (linkedReports ?? [])
        .map((r) => r.user_id as string | null)
        .filter((id): id is string => Boolean(id));

      if (ownerIds.length > 0 && !ownerIds.includes(user.id)) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "FORBIDDEN",
              message: "You can only update matches involving your own reports.",
            },
          },
          { status: 403 }
        );
      }
    }

    const { data, error } = await supabase
      .from("potential_matches")
      .update({ status: body.status })
      .eq("id", body.matchId.trim())
      .select()
      .single();

    if (error || !data) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "NOT_FOUND",
            message: error?.message ?? "Match record not found.",
          },
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: mapDbMatchRow(data),
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "DATABASE_ERROR",
          message:
            err instanceof Error ? err.message : "Failed to update match.",
        },
      },
      { status: 500 }
    );
  }
}
