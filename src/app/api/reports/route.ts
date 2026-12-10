import { NextResponse } from "next/server";
import { ITEM_CATEGORIES } from "@/lib/constants";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  ApiResponse,
  CreateReportPayload,
  ItemCategory,
  ItemReport,
  ReportStatus,
  ReportType,
} from "@/types/traceai";

interface DbReportRow {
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
  reporter_contact: string | null;
  reward_offered?: string | null;
  handover_location?: string | null;
  is_held_safely?: boolean | null;
  status: ReportStatus;
  created_at: string;
  updated_at: string;
}

const NETWORK_UNREACHABLE_MESSAGE =
  "Unable to reach the database service from this network. Please check your internet connection or try again from the deployed app.";

function formatDatabaseError(message: string): {
  status: number;
  code: string;
  message: string;
} {
  const lower = message.toLowerCase();
  if (
    lower.includes("fetch failed") ||
    lower.includes("econnreset") ||
    lower.includes("enotfound") ||
    lower.includes("etimedout")
  ) {
    return {
      status: 502,
      code: "SUPABASE_UNREACHABLE",
      message: NETWORK_UNREACHABLE_MESSAGE,
    };
  }
  return {
    status: 500,
    code: "DATABASE_ERROR",
    message,
  };
}

const VALID_CATEGORIES = new Set(ITEM_CATEGORIES.map((c) => c.value));

function mapDbRowToReport(row: DbReportRow): ItemReport {
  const base = {
    id: row.id,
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
    reporterContact: row.reporter_contact ?? undefined,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  if (row.report_type === "found") {
    return {
      ...base,
      reportType: "found",
      handoverLocation: row.handover_location ?? undefined,
      isHeldSafely: row.is_held_safely ?? true,
    };
  }

  return {
    ...base,
    reportType: "lost",
    rewardOffered: row.reward_offered ?? undefined,
  };
}

export async function GET() {
  const supabase = createSupabaseServerClient();

  if (!supabase) {
    const body: ApiResponse<ItemReport[]> = {
      success: false,
      error: {
        code: "SUPABASE_NOT_CONFIGURED",
        message:
          "Supabase environment variables are not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
      },
    };
    return NextResponse.json(body, { status: 503 });
  }

  try {
    const { data, error } = await supabase
      .from("reports")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      const formatted = formatDatabaseError(error.message);
      return NextResponse.json(
        {
          success: false,
          error: { code: formatted.code, message: formatted.message },
        },
        { status: formatted.status }
      );
    }

    const mapped = ((data ?? []) as DbReportRow[]).map(mapDbRowToReport);
    return NextResponse.json({ success: true, data: mapped });
  } catch (err) {
    const rawMessage =
      err instanceof Error ? err.message : "Failed to reach Supabase.";
    const formatted = formatDatabaseError(rawMessage);
    return NextResponse.json(
      {
        success: false,
        error: { code: formatted.code, message: formatted.message },
      },
      { status: formatted.status }
    );
  }
}

export async function POST(request: Request) {
  const supabase = createSupabaseServerClient();

  if (!supabase) {
    const body: ApiResponse<null> = {
      success: false,
      error: {
        code: "SUPABASE_NOT_CONFIGURED",
        message:
          "Supabase environment variables are not configured. Reports cannot be persisted yet.",
      },
    };
    return NextResponse.json(body, { status: 503 });
  }

  let payload: CreateReportPayload;
  try {
    payload = (await request.json()) as CreateReportPayload;
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: { code: "INVALID_JSON", message: "Request body must be valid JSON." },
      },
      { status: 400 }
    );
  }

  if (payload.reportType !== "lost" && payload.reportType !== "found") {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "reportType must be 'lost' or 'found'.",
        },
      },
      { status: 400 }
    );
  }

  if (!VALID_CATEGORIES.has(payload.category)) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid item category.",
        },
      },
      { status: 400 }
    );
  }

  if (
    !payload.title?.trim() ||
    !payload.description?.trim() ||
    !payload.locationArea?.trim()
  ) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Title, description, and location area are required.",
        },
      },
      { status: 400 }
    );
  }

  const parsedDate = payload.occurredAt ? new Date(payload.occurredAt) : new Date();
  if (Number.isNaN(parsedDate.getTime())) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "occurredAt must be a valid date/time.",
        },
      },
      { status: 400 }
    );
  }

  try {
    const { data, error } = await supabase
      .from("reports")
      .insert({
        report_type: payload.reportType,
        title: payload.title.trim(),
        description: payload.description.trim(),
        category: payload.category,
        color: payload.color?.trim() || null,
        brand: payload.brand?.trim() || null,
        distinctive_features: Array.isArray(payload.distinctiveFeatures)
          ? payload.distinctiveFeatures.map((s) => String(s).trim()).filter(Boolean)
          : [],
        location_area: payload.locationArea.trim(),
        location_landmark: payload.locationLandmark?.trim() || null,
        occurred_at: parsedDate.toISOString(),
        reporter_contact: payload.reporterContact?.trim() || null,
        reward_offered: payload.rewardOffered?.trim() || null,
        handover_location: payload.handoverLocation?.trim() || null,
        status: "open",
      })
      .select()
      .single();

    if (error) {
      const formatted = formatDatabaseError(error.message);
      return NextResponse.json(
        {
          success: false,
          error: { code: formatted.code, message: formatted.message },
        },
        { status: formatted.status }
      );
    }

    return NextResponse.json(
      { success: true, data: mapDbRowToReport(data as DbReportRow) },
      { status: 201 }
    );
  } catch (err) {
    const rawMessage =
      err instanceof Error ? err.message : "Failed to reach Supabase.";
    const formatted = formatDatabaseError(rawMessage);
    return NextResponse.json(
      {
        success: false,
        error: { code: formatted.code, message: formatted.message },
      },
      { status: formatted.status }
    );
  }
}
