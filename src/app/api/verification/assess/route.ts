import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { isGeminiConfigured } from "@/lib/env";
import {
  assessOwnershipClaim,
  type FoundItemVerificationContext,
  type InternalVerificationQuestion,
} from "@/lib/gemini/client";
import { signPayloadToken, verifyPayloadToken } from "@/lib/privacy";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  ApiResponse,
  ClaimAssessmentResult,
  ClaimEvidenceItem,
  ClaimVerdict,
} from "@/types/traceai";

interface ChallengeTokenPayload {
  claimId: string;
  foundReportId: string;
  lostReportId?: string;
  matchId?: string;
  questions: InternalVerificationQuestion[];
  exp: number;
}

function deterministicAssess(
  questions: InternalVerificationQuestion[],
  answers: Array<{ questionId: string; answer: string }>
): {
  assessmentScore: number;
  verdict: ClaimVerdict;
  summary: string;
  evidenceBreakdown: ClaimEvidenceItem[];
} {
  let totalPoints = 0;
  const breakdown: ClaimEvidenceItem[] = questions.map((q) => {
    const rawAns =
      answers.find((a) => a.questionId === q.id)?.answer?.trim() ?? "";
    if (!rawAns) {
      return {
        questionId: q.id,
        question: q.prompt,
        claimantAnswer: "(No answer provided)",
        alignment: "mismatch",
        note: "No answer submitted for this verification check.",
      };
    }

    const expectedTokens = new Set(
      q.expectedCriterion
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((t) => t.length >= 3)
    );
    const ansTokens = rawAns
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 3);

    let hits = 0;
    for (const t of ansTokens) {
      if (expectedTokens.has(t)) hits++;
    }

    if (hits >= 2) {
      totalPoints += 35;
      return {
        questionId: q.id,
        question: q.prompt,
        claimantAnswer: rawAns,
        alignment: "match",
        note: "Claimant response aligns with recorded item details.",
      };
    }
    if (hits === 1 || rawAns.length >= 12) {
      totalPoints += 18;
      return {
        questionId: q.id,
        question: q.prompt,
        claimantAnswer: rawAns,
        alignment: "partial",
        note: "Partial alignment; custodian should verify directly.",
      };
    }
    return {
      questionId: q.id,
      question: q.prompt,
      claimantAnswer: rawAns,
      alignment: "mismatch",
      note: "Insufficient overlap with recorded attributes.",
    };
  });

  const score = Math.max(0, Math.min(100, totalPoints));
  const verdict: ClaimVerdict =
    score >= 75
      ? "likely_owner"
      : score >= 45
        ? "needs_human_review"
        : "insufficient_evidence";

  return {
    assessmentScore: score,
    verdict,
    summary:
      "Deterministic verification assessment completed. Human confirmation is required before releasing the item.",
    evidenceBreakdown: breakdown,
  };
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
    claimId?: string;
    challengeToken?: string;
    claimantName?: string;
    claimantContact?: string;
    answers?: Array<{ questionId: string; answer: string }>;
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

  const tokenPayload = body.challengeToken
    ? verifyPayloadToken<ChallengeTokenPayload>(body.challengeToken)
    : null;

  if (!tokenPayload || tokenPayload.exp < Date.now()) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_CHALLENGE_TOKEN",
          message:
            "Verification challenge session is invalid or expired. Please regenerate questions.",
        },
      } satisfies ApiResponse<null>,
      { status: 401 }
    );
  }

  if (body.claimId && body.claimId.trim() !== tokenPayload.claimId) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "CLAIM_ID_MISMATCH",
          message: "Claim ID does not match the signed challenge session.",
        },
      } satisfies ApiResponse<null>,
      { status: 403 }
    );
  }

  if (!body.claimantName?.trim() || !body.claimantContact?.trim()) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Claimant name and contact information are required.",
        },
      } satisfies ApiResponse<null>,
      { status: 400 }
    );
  }

  const answers = Array.isArray(body.answers) ? body.answers : [];
  if (answers.every((a) => !a.answer?.trim())) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Please answer at least one verification question.",
        },
      } satisfies ApiResponse<null>,
      { status: 400 }
    );
  }

  try {
    const { data: foundRow, error } = await supabase
      .from("reports")
      .select("*")
      .eq("id", tokenPayload.foundReportId)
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

    let assessed: {
      assessmentScore: number;
      verdict: ClaimVerdict;
      summary: string;
      evidenceBreakdown: ClaimEvidenceItem[];
    };
    let modelUsed = "deterministic-fallback";

    if (isGeminiConfigured()) {
      try {
        const res = await assessOwnershipClaim(
          ctx,
          tokenPayload.questions,
          answers
        );
        assessed = res;
        modelUsed = res.modelUsed;
      } catch {
        assessed = deterministicAssess(tokenPayload.questions, answers);
      }
    } else {
      assessed = deterministicAssess(tokenPayload.questions, answers);
    }

    const claimStatus =
      assessed.verdict === "likely_owner" ? "ai_verified" : "needs_review";

    try {
      await supabase
        .from("ownership_claims")
        .update({
          claimant_name: body.claimantName.trim(),
          claimant_contact: body.claimantContact.trim(),
          answers,
          assessment_score: assessed.assessmentScore,
          assessment_summary: assessed.summary,
          evidence_breakdown: assessed.evidenceBreakdown,
          status: claimStatus,
        })
        .eq("id", tokenPayload.claimId);
    } catch {
      // Graceful fallback if ownership_claims table not yet migrated
    }

    const confirmationToken = signPayloadToken({
      claimId: tokenPayload.claimId,
      foundReportId: tokenPayload.foundReportId,
      lostReportId: tokenPayload.lostReportId,
      matchId: tokenPayload.matchId,
      assessmentScore: assessed.assessmentScore,
      verdict: assessed.verdict,
      exp: Date.now() + 60 * 60 * 1000,
    });

    const result: ClaimAssessmentResult = {
      claimId: tokenPayload.claimId,
      foundReportId: tokenPayload.foundReportId,
      lostReportId: tokenPayload.lostReportId,
      matchId: tokenPayload.matchId,
      claimantName: body.claimantName.trim(),
      assessmentScore: assessed.assessmentScore,
      verdict: assessed.verdict,
      summary: assessed.summary,
      evidenceBreakdown: assessed.evidenceBreakdown,
      requiresHumanConfirmation: true,
      confirmationToken,
      modelUsed,
    };

    return NextResponse.json({
      success: true,
      data: result,
    } satisfies ApiResponse<ClaimAssessmentResult>);
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "ASSESSMENT_ERROR",
          message:
            err instanceof Error ? err.message : "Failed to assess claim.",
        },
      } satisfies ApiResponse<null>,
      { status: 500 }
    );
  }
}
