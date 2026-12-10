import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { verifyPayloadToken } from "@/lib/privacy";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ApiResponse, ClaimConfirmationResult } from "@/types/traceai";

interface ConfirmationTokenPayload {
  claimId: string;
  foundReportId: string;
  lostReportId?: string;
  matchId?: string;
  assessmentScore: number;
  verdict: string;
  exp: number;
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
    confirmationToken?: string;
    decision?: "confirm_recovery" | "reject";
    confirmedBy?: string;
    confirmationCheck?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: { code: "INVALID_JSON", message: "Request body must be valid JSON." },
      } satisfies ApiResponse<null>,
      { status: 400 }
    );
  }

  const tokenPayload = body.confirmationToken
    ? verifyPayloadToken<ConfirmationTokenPayload>(body.confirmationToken)
    : null;

  if (!tokenPayload || tokenPayload.exp < Date.now()) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_CONFIRMATION_TOKEN",
          message: "Confirmation session is invalid or expired.",
        },
      } satisfies ApiResponse<null>,
      { status: 401 }
    );
  }

  if (
    body.decision !== "confirm_recovery" &&
    body.decision !== "reject"
  ) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "decision must be 'confirm_recovery' or 'reject'.",
        },
      } satisfies ApiResponse<null>,
      { status: 400 }
    );
  }

  if (!body.confirmedBy?.trim() || body.confirmationCheck !== true) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "HUMAN_CONFIRMATION_REQUIRED",
          message:
            "Explicit human reviewer name and confirmation checkbox are required.",
        },
      } satisfies ApiResponse<null>,
      { status: 400 }
    );
  }

  const confirmedAt = new Date().toISOString();
  const confirmedBy = body.confirmedBy.trim();

  try {
    // Prevent replaying an already finalized ownership claim if ownership_claims table exists
    try {
      const { data: existingClaim } = await supabase
        .from("ownership_claims")
        .select("status")
        .eq("id", tokenPayload.claimId)
        .maybeSingle();

      if (
        existingClaim &&
        (existingClaim.status === "confirmed_recovered" ||
          existingClaim.status === "rejected")
      ) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "CLAIM_ALREADY_FINALIZED",
              message: `This ownership claim has already been finalized (${existingClaim.status}).`,
            },
          } satisfies ApiResponse<null>,
          { status: 409 }
        );
      }
    } catch {
      // Ignore if ownership_claims table not migrated yet
    }

    let handoverLocation: string | undefined;
    let releasedContact: string | undefined;

    if (body.decision === "confirm_recovery") {
      const reportIdsToResolve = [tokenPayload.foundReportId];
      if (tokenPayload.lostReportId) {
        reportIdsToResolve.push(tokenPayload.lostReportId);
      }

      await supabase
        .from("reports")
        .update({ status: "resolved", updated_at: confirmedAt })
        .in("id", reportIdsToResolve);

      if (tokenPayload.matchId) {
        await supabase
          .from("potential_matches")
          .update({ status: "confirmed" })
          .eq("id", tokenPayload.matchId);
      }

      const { data: foundRow } = await supabase
        .from("reports")
        .select("handover_location, reporter_contact")
        .eq("id", tokenPayload.foundReportId)
        .single();

      if (foundRow) {
        handoverLocation = (foundRow.handover_location as string) ?? undefined;
        releasedContact = (foundRow.reporter_contact as string) ?? undefined;
      }
    } else if (tokenPayload.matchId) {
      await supabase
        .from("potential_matches")
        .update({ status: "dismissed" })
        .eq("id", tokenPayload.matchId);
    }

    try {
      await supabase
        .from("ownership_claims")
        .update({
          status:
            body.decision === "confirm_recovery"
              ? "confirmed_recovered"
              : "rejected",
          confirmed_by: confirmedBy,
          confirmed_at: confirmedAt,
        })
        .eq("id", tokenPayload.claimId);
    } catch {
      // Ignore if ownership_claims table not migrated
    }

    const result: ClaimConfirmationResult = {
      claimId: tokenPayload.claimId,
      decision: body.decision,
      confirmedBy,
      confirmedAt,
      foundReportId: tokenPayload.foundReportId,
      lostReportId: tokenPayload.lostReportId,
      matchId: tokenPayload.matchId,
      handoverLocation,
      releasedContact,
    };

    return NextResponse.json({
      success: true,
      data: result,
    } satisfies ApiResponse<ClaimConfirmationResult>);
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "CONFIRMATION_ERROR",
          message:
            err instanceof Error
              ? err.message
              : "Failed to record human confirmation.",
        },
      } satisfies ApiResponse<null>,
      { status: 500 }
    );
  }
}
