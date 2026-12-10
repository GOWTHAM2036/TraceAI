import { GoogleGenAI, Type } from "@google/genai";
import { getServerEnv, isGeminiConfigured } from "@/lib/env";
import type { InvestigationCandidate, MatchConfidence } from "@/types/traceai";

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

/**
 * Executes a text prompt against the configured Gemini model.
 * Throws if Gemini is not configured; callers should check `isGeminiConfigured()`.
 */
export async function generateGeminiAnalysis(
  prompt: string
): Promise<GeminiAnalysisResponse> {
  const client = createGeminiClient();
  if (!client) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const { geminiModel } = getServerEnv();
  const response = await client.models.generateContent({
    model: geminiModel,
    contents: prompt,
  });

  return {
    text: response.text ?? "",
    model: geminiModel,
  };
}

/**
 * Runs structured semantic matching and investigation analysis via Gemini.
 * Returns match scores (0-100), supporting evidence, and conflicting attributes.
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
    "You are TraceAI, a forensic lost-and-found investigation engine.",
    "Analyze the Target Item Query. If Candidate Reports are provided, evaluate EVERY candidate report for semantic similarity against the Target Item Query.",
    "Scoring rules:",
    "- 80-100 (high): Same item category/type with strong overlapping brand, model, color, distinctive features, or location/time.",
    "- 45-79 (medium): Plausible overlap on category or partial attributes, with some uncertainty or minor discrepancies.",
    "- 0-44 (low): Different item category, incompatible brand/model/color, or clearly unrelated items.",
    "For each candidate, list concrete supporting evidence in `matchingSignals` and concrete conflicts/mismatches in `discrepancies`.",
    "If no candidates are provided, return an empty `candidates` array and summarize key identifying attributes and verification questions in `summary` and `recommendedNextSteps`.",
    "",
    `Target Item Query:\n${query}`,
    "",
    candidates.length > 0
      ? `Candidate Reports (JSON):\n${JSON.stringify(candidates, null, 2)}`
      : "Candidate Reports: None provided.",
  ].join("\n");

  const response = await client.models.generateContent({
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
                rationale: { type: Type.STRING },
              },
              required: [
                "candidateReportId",
                "title",
                "score",
                "confidence",
                "matchingSignals",
                "discrepancies",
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
  });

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
      rationale: string;
    }>;
    recommendedNextSteps?: string[];
  };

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
        title: c.title,
        score: clampedScore,
        confidence,
        matchingSignals: Array.isArray(c.matchingSignals) ? c.matchingSignals : [],
        discrepancies: Array.isArray(c.discrepancies) ? c.discrepancies : [],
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
