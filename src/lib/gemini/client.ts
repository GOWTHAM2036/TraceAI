import { GoogleGenAI, Type } from "@google/genai";
import { ITEM_CATEGORIES } from "@/lib/constants";
import { getServerEnv, isGeminiConfigured } from "@/lib/env";
import type {
  ClaimEvidenceItem,
  ClaimVerdict,
  InvestigationCandidate,
  ItemCategory,
  MatchConfidence,
  ReportType,
  VisualAnalysisResult,
} from "@/types/traceai";

const VALID_CATEGORIES = new Set<ItemCategory>(
  ITEM_CATEGORIES.map((c) => c.value)
);

const DEFAULT_TIMEOUT_MS = 14000;

/**
 * Creates a server-only Google Gemini client.
 * Never import this module in Client Components.
 */
export function createGeminiClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) {
    return null;
  }

  const { geminiApiKey } = getServerEnv();
  return new GoogleGenAI({ apiKey: geminiApiKey });
}

export async function withTimeoutAndRetry<T>(
  operation: () => Promise<T>,
  options: { timeoutMs?: number; retries?: number } = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRetries = options.retries ?? 1;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race<T>([
        operation(),
        new Promise<T>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`Gemini request timed out after ${timeoutMs}ms.`)),
            timeoutMs
          );
        }),
      ]);
      if (timer) clearTimeout(timer);
      return result;
    } catch (err) {
      if (timer) clearTimeout(timer);
      lastError = err;
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      const isNonRetryable =
        msg.includes("api_key") ||
        msg.includes("invalid argument") ||
        msg.includes("permission") ||
        msg.includes("not configured");
      if (isNonRetryable || attempt === maxRetries) {
        break;
      }
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini request failed.");
}

export interface GeminiAnalysisResponse {
  text: string;
  model: string;
}

export interface MatchCandidateInput {
  id: string;
  reportType: "lost" | "found";
  title: string;
  description: string;
  category?: string;
  color?: string;
  brand?: string;
  distinctiveFeatures?: string[];
  locationArea?: string;
  locationLandmark?: string;
  occurredAt?: string;
}

export interface StructuredInvestigationOutput {
  summary: string;
  candidates: InvestigationCandidate[];
  recommendedNextSteps: string[];
  model: string;
}

export async function generateGeminiAnalysis(
  prompt: string
): Promise<GeminiAnalysisResponse> {
  const client = createGeminiClient();
  if (!client) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const { geminiModel } = getServerEnv();
  const response = await withTimeoutAndRetry(() =>
    client.models.generateContent({
      model: geminiModel,
      contents: prompt,
    })
  );

  return {
    text: response.text ?? "",
    model: geminiModel,
  };
}

/**
 * Runs structured semantic matching and investigation analysis via Gemini.
 * Returns similarity scores (0-100), supporting evidence, conflicts, and missing info.
 */
export async function runSemanticMatchAnalysis(
  query: string,
  candidates: MatchCandidateInput[]
): Promise<StructuredInvestigationOutput> {
  const client = createGeminiClient();
  if (!client) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const { geminiModel } = getServerEnv();

  const prompt = [
    "You are TraceAI, an evidence-driven lost-and-found forensic investigation engine.",
    "Analyze the Target Item Query. If Candidate Reports are provided, evaluate EVERY candidate report for semantic similarity against the Target Item Query.",
    "Important rules:",
    "- Similarity score is NOT proof of ownership. Never claim ownership is verified.",
    "- Scoring rules:",
    "  * 80-100 (high): Same item category/type with strong overlapping brand, model, color, distinctive features, or location/time.",
    "  * 45-79 (medium): Plausible overlap on category or partial attributes, with some uncertainty or minor discrepancies.",
    "  * 0-44 (low): Different item category, incompatible brand/model/color, or clearly unrelated items.",
    "- For each candidate, list concrete supporting evidence in `matchingSignals`, concrete conflicts/mismatches in `discrepancies`, and unconfirmed/missing details needed to verify ownership in `missingInformation`.",
    "- Provide a concise `recommendedAction` for each candidate (e.g. 'Run ownership verification questions on lock screen & serial digits').",
    "- Never fabricate attributes not present in the query or candidate reports.",
    "",
    `Target Item Query:\n${query}`,
    "",
    candidates.length > 0
      ? `Candidate Reports (JSON):\n${JSON.stringify(candidates, null, 2)}`
      : "Candidate Reports: None provided.",
  ].join("\n");

  const response = await withTimeoutAndRetry(() =>
    client.models.generateContent({
      model: geminiModel,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            candidates: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  candidateReportId: { type: Type.STRING },
                  title: { type: Type.STRING },
                  score: { type: Type.INTEGER },
                  confidence: { type: Type.STRING },
                  matchingSignals: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  discrepancies: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  missingInformation: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  recommendedAction: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                },
                required: [
                  "candidateReportId",
                  "title",
                  "score",
                  "confidence",
                  "matchingSignals",
                  "discrepancies",
                  "missingInformation",
                  "recommendedAction",
                  "rationale",
                ],
              },
            },
            recommendedNextSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ["summary", "candidates", "recommendedNextSteps"],
        },
      },
    })
  );

  const rawText = response.text ?? "{}";
  const parsed = JSON.parse(rawText) as {
    summary?: string;
    candidates?: Array<{
      candidateReportId: string;
      title: string;
      score: number;
      confidence: string;
      matchingSignals: string[];
      discrepancies: string[];
      missingInformation?: string[];
      recommendedAction?: string;
      rationale: string;
    }>;
    recommendedNextSteps?: string[];
  };

  const candidateTypeMap = new Map(
    candidates.map((cand) => [cand.id, cand.reportType])
  );

  const normalizedCandidates: InvestigationCandidate[] = (
    parsed.candidates ?? []
  )
    .map((c) => {
      const clampedScore = Math.max(0, Math.min(100, Math.round(c.score ?? 0)));
      const confidence: MatchConfidence =
        clampedScore >= 75
          ? "high"
          : clampedScore >= 45
            ? "medium"
            : "low";

      return {
        candidateReportId: c.candidateReportId,
        reportType: candidateTypeMap.get(c.candidateReportId),
        title: c.title,
        score: clampedScore,
        confidence,
        matchingSignals: Array.isArray(c.matchingSignals)
          ? c.matchingSignals
          : [],
        discrepancies: Array.isArray(c.discrepancies) ? c.discrepancies : [],
        missingInformation: Array.isArray(c.missingInformation)
          ? c.missingInformation
          : [],
        recommendedAction: c.recommendedAction?.trim() || undefined,
        rationale: c.rationale ?? "",
      };
    })
    .sort((a, b) => b.score - a.score);

  return {
    summary: parsed.summary ?? "Investigation completed.",
    candidates: normalizedCandidates,
    recommendedNextSteps: Array.isArray(parsed.recommendedNextSteps)
      ? parsed.recommendedNextSteps
      : [],
    model: geminiModel,
  };
}

/**
 * Multimodal image analysis using Gemini.
 * Strictly instructed to extract ONLY visibly observable characteristics.
 */
export async function analyzeItemImage(
  base64Data: string,
  mimeType: string,
  reportType?: ReportType
): Promise<VisualAnalysisResult> {
  const client = createGeminiClient();
  if (!client) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const { geminiModel } = getServerEnv();

  const prompt = [
    `You are TraceAI Visual Evidence Extractor analyzing a ${reportType ?? "lost/found"} item photograph.`,
    "CRITICAL RULES:",
    "1. Extract ONLY characteristics that are clearly and directly visible in the photograph.",
    "2. NEVER fabricate, guess, or infer brand names, model numbers, contents, or markings that are not visibly legible.",
    "3. If brand or text is not clearly readable, return an empty string `\"\"` for `brand`.",
    "4. Valid categories: electronics, documents, accessories, bags, keys, clothing, other.",
    "5. Check for sensitive information in the photo (faces, ID card numbers, credit cards, phone numbers, email addresses, license plates). If any are visible, add a clear warning in `privacyWarnings`.",
    "6. In `confidenceNote`, state what is clearly visible versus obscured/unclear.",
  ].join("\n");

  const response = await withTimeoutAndRetry(() =>
    client.models.generateContent({
      model: geminiModel,
      contents: [
        {
          inlineData: {
            mimeType,
            data: base64Data,
          },
        },
        { text: prompt },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            category: { type: Type.STRING },
            color: { type: Type.STRING },
            brand: { type: Type.STRING },
            visibleFeatures: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            summary: { type: Type.STRING },
            privacyWarnings: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            confidenceNote: { type: Type.STRING },
          },
          required: [
            "title",
            "category",
            "color",
            "brand",
            "visibleFeatures",
            "summary",
            "privacyWarnings",
            "confidenceNote",
          ],
        },
      },
    })
  );

  const parsed = JSON.parse(response.text ?? "{}") as Partial<VisualAnalysisResult>;
  const category: ItemCategory = VALID_CATEGORIES.has(
    parsed.category as ItemCategory
  )
    ? (parsed.category as ItemCategory)
    : "other";

  return {
    title: parsed.title?.trim() || "Unidentified Item",
    category,
    color: parsed.color?.trim() || "",
    brand: parsed.brand?.trim() || "",
    visibleFeatures: Array.isArray(parsed.visibleFeatures)
      ? parsed.visibleFeatures.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
      : [],
    summary: parsed.summary?.trim() || "Visual attributes extracted from photo.",
    privacyWarnings: Array.isArray(parsed.privacyWarnings)
      ? parsed.privacyWarnings.map((s) => String(s).trim()).filter(Boolean)
      : [],
    confidenceNote:
      parsed.confidenceNote?.trim() || "Based strictly on visible areas in the image.",
    modelUsed: geminiModel,
  };
}

export interface InternalVerificationQuestion {
  id: string;
  prompt: string;
  hint?: string;
  expectedCriterion: string;
}

export interface FoundItemVerificationContext {
  id: string;
  title: string;
  description: string;
  category: string;
  color?: string | null;
  brand?: string | null;
  distinctiveFeatures: string[];
  privateAttributes: string[];
  locationArea: string;
  locationLandmark?: string | null;
  occurredAt: string;
}

/**
 * Generates ownership verification questions from found item attributes & private clues.
 * Expected criteria are kept server-side and NEVER returned to claimants.
 */
export async function generateVerificationQuestions(
  foundItem: FoundItemVerificationContext
): Promise<{ questions: InternalVerificationQuestion[]; modelUsed: string }> {
  const client = createGeminiClient();
  if (!client) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const { geminiModel } = getServerEnv();

  const prompt = [
    "You are TraceAI Ownership Verification Designer.",
    "Generate 3 concise, specific ownership verification questions for a claimant trying to prove they own this found item.",
    "Rules:",
    "- Prioritize `privateAttributes` if provided, then specific `distinctiveFeatures`, contents, or exact location/time details.",
    "- Questions must NOT reveal the answer in the question text.",
    "- Each question must include an `expectedCriterion` (used strictly on the server to grade the claimant's answer).",
    "",
    `Found Item Context (JSON):\n${JSON.stringify(foundItem, null, 2)}`,
  ].join("\n");

  const response = await withTimeoutAndRetry(() =>
    client.models.generateContent({
      model: geminiModel,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  prompt: { type: Type.STRING },
                  hint: { type: Type.STRING },
                  expectedCriterion: { type: Type.STRING },
                },
                required: ["id", "prompt", "expectedCriterion"],
              },
            },
          },
          required: ["questions"],
        },
      },
    })
  );

  const parsed = JSON.parse(response.text ?? "{}") as {
    questions?: InternalVerificationQuestion[];
  };

  const questions = (parsed.questions ?? [])
    .slice(0, 4)
    .map((q, idx) => ({
      id: q.id?.trim() || `q-${idx + 1}`,
      prompt: q.prompt?.trim() || "Describe a unique identifying mark on this item.",
      hint: q.hint?.trim() || undefined,
      expectedCriterion: q.expectedCriterion?.trim() || foundItem.description,
    }));

  return { questions, modelUsed: geminiModel };
}

/**
 * Assesses claimant answers against server-held expected criteria.
 * Always requires human confirmation before marking item recovered.
 */
export async function assessOwnershipClaim(
  foundItem: FoundItemVerificationContext,
  questions: InternalVerificationQuestion[],
  claimantAnswers: Array<{ questionId: string; answer: string }>
): Promise<{
  assessmentScore: number;
  verdict: ClaimVerdict;
  summary: string;
  evidenceBreakdown: ClaimEvidenceItem[];
  modelUsed: string;
}> {
  const client = createGeminiClient();
  if (!client) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const { geminiModel } = getServerEnv();

  const qaPairs = questions.map((q) => {
    const ans =
      claimantAnswers.find((a) => a.questionId === q.id)?.answer?.trim() ?? "";
    return {
      questionId: q.id,
      question: q.prompt,
      expectedCriterion: q.expectedCriterion,
      claimantAnswer: ans || "(No answer provided)",
    };
  });

  const prompt = [
    "You are TraceAI Ownership Claim Assessor.",
    "Evaluate the claimant's answers against the found item context and server-held expected criteria.",
    "Rules:",
    "- Be strict and evidence-based. Vague or generic answers should not score high.",
    "- `alignment` for each question must be one of: 'match', 'partial', 'mismatch'.",
    "- `assessmentScore` is 0-100.",
    "- `verdict` must be 'likely_owner' (>=75), 'needs_human_review' (45-74), or 'insufficient_evidence' (<45).",
    "- Remember: a human custodian still has final confirmation authority.",
    "",
    `Found Item Context:\n${JSON.stringify(foundItem, null, 2)}`,
    "",
    `Questions, Expected Criteria, and Claimant Answers:\n${JSON.stringify(qaPairs, null, 2)}`,
  ].join("\n");

  const response = await withTimeoutAndRetry(() =>
    client.models.generateContent({
      model: geminiModel,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            assessmentScore: { type: Type.INTEGER },
            verdict: { type: Type.STRING },
            summary: { type: Type.STRING },
            evidenceBreakdown: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  questionId: { type: Type.STRING },
                  question: { type: Type.STRING },
                  claimantAnswer: { type: Type.STRING },
                  alignment: { type: Type.STRING },
                  note: { type: Type.STRING },
                },
                required: [
                  "questionId",
                  "question",
                  "claimantAnswer",
                  "alignment",
                  "note",
                ],
              },
            },
          },
          required: ["assessmentScore", "verdict", "summary", "evidenceBreakdown"],
        },
      },
    })
  );

  const parsed = JSON.parse(response.text ?? "{}") as {
    assessmentScore?: number;
    verdict?: string;
    summary?: string;
    evidenceBreakdown?: ClaimEvidenceItem[];
  };

  const score = Math.max(0, Math.min(100, Math.round(parsed.assessmentScore ?? 0)));
  const verdict: ClaimVerdict =
    score >= 75
      ? "likely_owner"
      : score >= 45
        ? "needs_human_review"
        : "insufficient_evidence";

  return {
    assessmentScore: score,
    verdict,
    summary: parsed.summary?.trim() || "Claim assessment completed.",
    evidenceBreakdown: Array.isArray(parsed.evidenceBreakdown)
      ? parsed.evidenceBreakdown.map((item) => ({
          questionId: item.questionId,
          question: item.question,
          claimantAnswer: item.claimantAnswer,
          alignment:
            item.alignment === "match" ||
            item.alignment === "partial" ||
            item.alignment === "mismatch"
              ? item.alignment
              : "partial",
          note: item.note ?? "",
        }))
      : [],
    modelUsed: geminiModel,
  };
}
