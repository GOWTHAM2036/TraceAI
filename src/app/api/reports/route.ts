import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { ITEM_CATEGORIES } from "@/lib/constants";
import { getServerEnv } from "@/lib/env";
import {
  runAutomaticMatchingForReport,
  type ReportMatchRow,
} from "@/lib/matching";
import { maskContact } from "@/lib/privacy";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  ApiResponse,
  CreateReportPayload,
  CreateReportResponse,
  ItemCategory,
  ItemReport,
  ReportStatus,
  ReportType,
  VisualAnalysisResult,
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
  private_attributes?: string[] | null;
  visual_analysis?: VisualAnalysisResult | null;
  location_area: string;
  location_landmark: string | null;
  occurred_at: string;
  image_urls: string[] | null;
  reporter_contact: string | null;
  reward_offered?: string | null;
  handover_location?: string | null;
  is_held_safely?: boolean | null;
  status: ReportStatus;
  user_id?: string | null;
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

/**
 * Maps a DB report row to public-safe ItemReport.
 * Redacts raw reporterContact and privateAttributes to protect privacy.
 */
function mapDbRowToPublicReport(row: DbReportRow): ItemReport {
  const masked = maskContact(row.reporter_contact);
  const base = {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    color: row.color ?? undefined,
    brand: row.brand ?? undefined,
    distinctiveFeatures: row.distinctive_features ?? [],
    visualAnalysis: row.visual_analysis ?? undefined,
    location: {
      area: row.location_area,
      buildingOrLandmark: row.location_landmark ?? undefined,
    },
    occurredAt: row.occurred_at,
    imageUrls: row.image_urls ?? [],
    maskedContact: masked,
    hasContact: Boolean(row.reporter_contact?.trim()),
    hasPrivateClues: Boolean(row.private_attributes && row.private_attributes.length > 0),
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

function normalizeForDuplicateCheck(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "").trim();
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
      .limit(60);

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

    const mapped = ((data ?? []) as DbReportRow[]).map(mapDbRowToPublicReport);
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
  const { user, configured } = await getAuthenticatedUser(request);
  if (configured && !user) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "UNAUTHORIZED", message: "Authentication is required to submit reports." },
      },
      { status: 401 }
    );
  }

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

  // Validate image URLs / data URLs
  const sanitizedImages: string[] = [];
  if (Array.isArray(payload.imageUrls)) {
    for (const rawUrl of payload.imageUrls.slice(0, 4)) {
      const u = String(rawUrl).trim();
      if (!u) continue;
      if (u.startsWith("data:")) {
        if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(u)) {
          return NextResponse.json(
            {
              success: false,
              error: {
                code: "INVALID_IMAGE_FORMAT",
                message: "Only JPEG, PNG, and WebP images are supported.",
              },
            },
            { status: 400 }
          );
        }
        if (u.length > 4_200_000) {
          return NextResponse.json(
            {
              success: false,
              error: {
                code: "IMAGE_TOO_LARGE",
                message: "Uploaded image exceeds the maximum encoded size limit.",
              },
            },
            { status: 400 }
          );
        }
      }
      sanitizedImages.push(u);
    }
  }

  try {
    // Duplicate submission check (within last 24h)
    if (!payload.allowDuplicate) {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data: recentSameType } = await supabase
        .from("reports")
        .select("id, title, location_area, created_at, status")
        .eq("report_type", payload.reportType)
        .eq("category", payload.category)
        .gte("created_at", since)
        .neq("status", "archived")
        .limit(25);

      const normTitle = normalizeForDuplicateCheck(payload.title);
      const normArea = normalizeForDuplicateCheck(payload.locationArea);

      const duplicate = (recentSameType ?? []).find((row) => {
        const rTitle = normalizeForDuplicateCheck(String(row.title ?? ""));
        const rArea = normalizeForDuplicateCheck(String(row.location_area ?? ""));
        return rTitle === normTitle && rArea === normArea;
      });

      if (duplicate) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "DUPLICATE_REPORT",
              message: `A similar ${payload.reportType} report ("${duplicate.title}") at "${duplicate.location_area}" was already submitted in the last 24 hours.`,
            },
          },
          { status: 409 }
        );
      }
    }

    const baseInsert = {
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
      image_urls: sanitizedImages,
      reporter_contact: payload.reporterContact?.trim() || null,
      reward_offered: payload.rewardOffered?.trim() || null,
      handover_location: payload.handoverLocation?.trim() || null,
      status: "open" as const,
    };

    const extendedInsert = {
      ...baseInsert,
      user_id: user?.id ?? null,
      private_attributes: Array.isArray(payload.privateAttributes)
        ? payload.privateAttributes.map((s) => String(s).trim()).filter(Boolean)
        : [],
      visual_analysis: payload.visualAnalysis ?? null,
    };

    let insertedRow: DbReportRow | null = null;

    const { data, error } = await supabase
      .from("reports")
      .insert(extendedInsert)
      .select()
      .single();

    if (error) {
      // Graceful fallback if live Supabase table hasn't had private_attributes / visual_analysis / user_id columns migrated yet
      if (
        error.message.includes("private_attributes") ||
        error.message.includes("visual_analysis") ||
        error.message.includes("user_id") ||
        error.code === "42703" ||
        error.code === "PGRST204"
      ) {
        const { data: fallbackData, error: fallbackError } = await supabase
          .from("reports")
          .insert(baseInsert)
          .select()
          .single();

        if (fallbackError) {
          const formatted = formatDatabaseError(fallbackError.message);
          return NextResponse.json(
            {
              success: false,
              error: { code: formatted.code, message: formatted.message },
            },
            { status: formatted.status }
          );
        }
        insertedRow = fallbackData as DbReportRow;
      } else {
        const formatted = formatDatabaseError(error.message);
        return NextResponse.json(
          {
            success: false,
            error: { code: formatted.code, message: formatted.message },
          },
          { status: formatted.status }
        );
      }
    } else {
      insertedRow = data as DbReportRow;
    }

    // Phase 1: Automatic opposite-type matching on report submission
    let matchingSummary: CreateReportResponse["matching"] = {
      ran: false,
      shortlistedCount: 0,
      matchesCreated: 0,
      topMatchScore: null,
      matches: [],
    };

    try {
      matchingSummary = await runAutomaticMatchingForReport(
        supabase,
        insertedRow as ReportMatchRow
      );
      if (
        matchingSummary.topMatchScore !== null &&
        matchingSummary.topMatchScore >= 55 &&
        insertedRow.status === "open"
      ) {
        insertedRow.status = "matched";
      }
    } catch {
      matchingSummary = {
        ran: false,
        shortlistedCount: 0,
        matchesCreated: 0,
        topMatchScore: null,
        matches: [],
        note: "Automatic matching deferred; you can run AI Detective manually.",
      };
    }

    const responseData: CreateReportResponse = {
      report: mapDbRowToPublicReport(insertedRow),
      matching: matchingSummary,
    };

    return NextResponse.json(
      { success: true, data: responseData },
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

const VALID_STATUSES = new Set<ReportStatus>([
  "open",
  "investigating",
  "matched",
  "resolved",
  "archived",
]);

export async function PATCH(request: Request) {
  const { user, configured } = await getAuthenticatedUser(request);
  if (configured && !user) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "UNAUTHORIZED", message: "Authentication is required to update reports." },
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
          message:
            "Supabase environment variables are not configured. Status updates cannot be persisted.",
        },
      },
      { status: 503 }
    );
  }

  let payload: { id?: string; status?: ReportStatus; humanConfirmed?: boolean };
  try {
    payload = (await request.json()) as {
      id?: string;
      status?: ReportStatus;
      humanConfirmed?: boolean;
    };
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: { code: "INVALID_JSON", message: "Request body must be valid JSON." },
      },
      { status: 400 }
    );
  }

  if (!payload.id?.trim() || !payload.status || !VALID_STATUSES.has(payload.status)) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Valid report id and status are required.",
        },
      },
      { status: 400 }
    );
  }

  if (payload.status === "resolved" && payload.humanConfirmed !== true) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "HUMAN_CONFIRMATION_REQUIRED",
          message:
            "Marking an item as recovered/resolved requires explicit human confirmation.",
        },
      },
      { status: 400 }
    );
  }

  try {
    const { data: existingRow } = await supabase
      .from("reports")
      .select("id, user_id")
      .eq("id", payload.id.trim())
      .maybeSingle();

    if (
      existingRow &&
      existingRow.user_id &&
      user &&
      existingRow.user_id !== user.id
    ) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "You can only modify your own reports.",
          },
        },
        { status: 403 }
      );
    }

    const { data, error } = await supabase
      .from("reports")
      .update({ status: payload.status, updated_at: new Date().toISOString() })
      .eq("id", payload.id.trim())
      .select()
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return NextResponse.json(
          {
            success: false,
            error: { code: "NOT_FOUND", message: "Report not found." },
          },
          { status: 404 }
        );
      }
      const formatted = formatDatabaseError(error.message);
      return NextResponse.json(
        {
          success: false,
          error: { code: formatted.code, message: formatted.message },
        },
        { status: formatted.status }
      );
    }

    return NextResponse.json({
      success: true,
      data: mapDbRowToPublicReport(data as DbReportRow),
    });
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

export async function DELETE(request: Request) {
  const { supabaseServiceRoleKey } = getServerEnv();
  const adminHeader = request.headers.get("x-admin-key")?.trim() ?? "";

  if (!supabaseServiceRoleKey || adminHeader !== supabaseServiceRoleKey) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Administrator authorization is required to delete reports.",
        },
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
          message: "Supabase environment variables are not configured.",
        },
      },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();

  if (!id) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Report id query parameter is required.",
        },
      },
      { status: 400 }
    );
  }

  try {
    const { error } = await supabase.from("reports").delete().eq("id", id);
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
    return NextResponse.json({ success: true, data: { deletedId: id } });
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
