import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { isGeminiConfigured } from "@/lib/env";
import {
  generateVerificationQuestions,
  type FoundItemVerificationContext,
  type InternalVerificationQuestion,
} from "@/lib/gemini/client";
import { signPayloadToken } from "@/lib/privacy";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ApiResponse, VerificationChallengeResponse } from "@/types/traceai";

function buildFallbackQuestions(
  ctx: FoundItemVerificationContext
): InternalVerificationQuestion[] {
  const questions: InternalVerificationQuestion[] = [];

  if (ctx.privateAttributes.length > 0) {
    questions.push({
      id: "q-1",
      prompt:
        "Name a private or hidden detail on or inside this item that is not visible from the outside.",
      hint: "For example: lock screen, contents, engraving, or last digits.",
      expectedCriterion: ctx.privateAttributes.join("; "),
    });
  } else if (ctx.distinctiveFeatures.length > 0) {
    questions.push({
      id: "q-1",
      prompt:
        "Describe at least one distinctive mark, sticker, case, or wear pattern on the item.",
      hint: "Be as specific as possible.",
      expectedCriterion: ctx.distinctiveFeatures.join("; "),
    });
  } else {
    questions.push({
      id: "q-1",
      prompt: "Describe any unique identifying mark or accessory attached to the item.",
      expectedCriterion: ctx.description,
    });
  }

  questions.push({
    id: "q-2",
    prompt: "Where and approximately when did you last have or lose this item?",
    hint: "Include building, room, or area.",
    expectedCriterion: `${ctx.locationArea} ${ctx.locationLandmark ?? ""} around ${ctx.occurredAt}`,
  });

  questions.push({
    id: "q-3",
    prompt:
      "Confirm the exact brand, color, or any additional contents/accessories associated with it.",
    expectedCriterion: [ctx.brand, ctx.color, ctx.description]
      .filter(Boolean)
      .join(" | "),
  });

  return questions;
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
      } satisfies ApiResponse<null>,
      { status: 503 }
    );
  }

  let body: {
    foundReportId?: string;
    lostReportId?: string;
    matchId?: string;
  };
  try {
    body = (await request.json()) as {
      foundReportId?: string;
      lostReportId?: string;
      matchId?: string;
    };
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: { code: "INVALID_JSON", message: "Request body must be valid JSON." },
      } satisfies ApiResponse<null>,
      { status: 400 }
    );
  }

  const foundReportId = body.foundReportId?.trim();
  if (!foundReportId) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "foundReportId is required to generate verification questions.",
        },
      } satisfies ApiResponse<null>,
      { status: 400 }
    );
  }

  try {
    const { data: foundRow, error } = await supabase
      .from("reports")
      .select("*")
      .eq("id", foundReportId)
      .single();

    if (error || !foundRow) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "NOT_FOUND", message: "Found item report not found." },
        } satisfies ApiResponse<null>,
        { status: 404 }
      );
    }

    if (foundRow.report_type !== "found") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_REPORT_TYPE",
            message:
              "Ownership verification questions can only be generated against a found-item report.",
          },
        } satisfies ApiResponse<null>,
        { status: 400 }
      );
    }

    const ctx: FoundItemVerificationContext = {
      id: foundRow.id as string,
      title: foundRow.title as string,
      description: foundRow.description as string,
      category: foundRow.category as string,
      color: (foundRow.color as string) ?? null,
      brand: (foundRow.brand as string) ?? null,
      distinctiveFeatures: Array.isArray(foundRow.distinctive_features)
        ? (foundRow.distinctive_features as string[])
        : [],
      privateAttributes: Array.isArray(foundRow.private_attributes)
        ? (foundRow.private_attributes as string[])
        : [],
      locationArea: foundRow.location_area as string,
      locationLandmark: (foundRow.location_landmark as string) ?? null,
      occurredAt: foundRow.occurred_at as string,
    };

    let internalQuestions: InternalVerificationQuestion[];
    let modelUsed = "deterministic-fallback";

    if (isGeminiConfigured()) {
      try {
        const generated = await generateVerificationQuestions(ctx);
        internalQuestions =
          generated.questions.length > 0
            ? generated.questions
            : buildFallbackQuestions(ctx);
        modelUsed = generated.modelUsed;
      } catch {
        internalQuestions = buildFallbackQuestions(ctx);
      }
    } else {
      internalQuestions = buildFallbackQuestions(ctx);
    }

    const claimId = crypto.randomUUID();
    const challengeToken = signPayloadToken({
      claimId,
      foundReportId,
      lostReportId: body.lostReportId?.trim() || undefined,
      matchId: body.matchId?.trim() || undefined,
      questions: internalQuestions,
      exp: Date.now() + 60 * 60 * 1000, // 1 hour
    });

    // Best-effort persistence in ownership_claims (graceful if table not migrated yet)
    try {
      await supabase.from("ownership_claims").insert({
        id: claimId,
        match_id: body.matchId?.trim() || null,
        lost_report_id: body.lostReportId?.trim() || null,
        found_report_id: foundReportId,
        claimant_name: "Pending claimant",
        claimant_contact: "Pending",
        questions: internalQuestions,
        status: "questions_generated",
      });
    } catch {
      // Ignore if ownership_claims table isn't migrated yet; HMAC challengeToken carries verified session
    }

    // Strip expectedCriterion before returning to claimant!
    const publicQuestions = internalQuestions.map((q) => ({
      id: q.id,
      prompt: q.prompt,
      hint: q.hint,
    }));

    const response: VerificationChallengeResponse = {
      claimId,
      foundReportId,
      foundItemTitle: ctx.title,
      challengeToken,
      questions: publicQuestions,
      modelUsed,
    };

    return NextResponse.json({
      success: true,
      data: response,
    } satisfies ApiResponse<VerificationChallengeResponse>);
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VERIFICATION_ERROR",
          message:
            err instanceof Error
              ? err.message
              : "Failed to generate verification questions.",
        },
      } satisfies ApiResponse<null>,
      { status: 500 }
    );
  }
}
