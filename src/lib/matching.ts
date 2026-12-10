import type { SupabaseClient } from "@supabase/supabase-js";
import { isGeminiConfigured } from "@/lib/env";
import {
  runSemanticMatchAnalysis,
  type MatchCandidateInput,
} from "@/lib/gemini/client";
import type {
  ItemCategory,
  MatchConfidence,
  MatchStatus,
  PotentialMatch,
  ReportStatus,
  ReportType,
  VisualAnalysisResult,
} from "@/types/traceai";

export interface ReportMatchRow {
  id: string;
  report_type: ReportType;
  title: string;
  description: string;
  category: ItemCategory;
  color: string | null;
  brand: string | null;
  distinctive_features: string[] | null;
  visual_analysis?: VisualAnalysisResult | null;
  location_area: string;
  location_landmark: string | null;
  occurred_at: string;
  status: ReportStatus;
}

interface ShortlistedCandidate {
  row: ReportMatchRow;
  heuristicScore: number;
  matchedSignals: string[];
  discrepancies: string[];
  missingInformation: string[];
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 2)
  );
}

function tokenOverlapRatio(a: string, b: string): number {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const token of setA) {
    if (setB.has(token)) shared++;
  }
  return shared / Math.max(1, Math.min(setA.size, setB.size));
}

export function shortlistOppositeCandidates(
  target: ReportMatchRow,
  pool: ReportMatchRow[],
  limit = 6
): ShortlistedCandidate[] {
  const oppositeType: ReportType =
    target.report_type === "lost" ? "found" : "lost";

  const targetTime = new Date(target.occurred_at).getTime();
  const targetFeatures = (target.distinctive_features ?? []).map((f) =>
    f.toLowerCase()
  );

  const scored: ShortlistedCandidate[] = [];

  for (const candidate of pool) {
    if (candidate.id === target.id) continue;
    if (candidate.report_type !== oppositeType) continue;
    if (candidate.status === "resolved" || candidate.status === "archived") {
      continue;
    }

    let score = 0;
    const matchedSignals: string[] = [];
    const discrepancies: string[] = [];
    const missingInformation: string[] = [];

    // 1. Category
    if (candidate.category === target.category) {
      score += 28;
      matchedSignals.push(`Same category (${candidate.category})`);
    } else if (
      candidate.category === "other" ||
      target.category === "other"
    ) {
      score += 8;
      missingInformation.push("Confirm exact item category");
    } else {
      discrepancies.push(
        `Category differs (${target.category} vs ${candidate.category})`
      );
    }

    // 2. Brand
    if (target.brand && candidate.brand) {
      if (
        target.brand.trim().toLowerCase() ===
        candidate.brand.trim().toLowerCase()
      ) {
        score += 20;
        matchedSignals.push(`Matching brand (${candidate.brand})`);
      } else {
        score -= 12;
        discrepancies.push(
          `Brand mismatch (${target.brand} vs ${candidate.brand})`
        );
      }
    } else if (target.brand || candidate.brand) {
      missingInformation.push("Brand not specified on both reports");
    }

    // 3. Color
    if (target.color && candidate.color) {
      const cA = target.color.trim().toLowerCase();
      const cB = candidate.color.trim().toLowerCase();
      if (cA === cB || cA.includes(cB) || cB.includes(cA)) {
        score += 14;
        matchedSignals.push(`Matching color (${candidate.color})`);
      } else {
        score -= 6;
        discrepancies.push(
          `Color differs (${target.color} vs ${candidate.color})`
        );
      }
    } else if (target.color || candidate.color) {
      missingInformation.push("Color not specified on both reports");
    }

    // 4. Location proximity
    const locOverlap = tokenOverlapRatio(
      `${target.location_area} ${target.location_landmark ?? ""}`,
      `${candidate.location_area} ${candidate.location_landmark ?? ""}`
    );
    if (locOverlap >= 0.4) {
      score += 16;
      matchedSignals.push(`Nearby location (${candidate.location_area})`);
    } else if (locOverlap > 0) {
      score += 8;
      matchedSignals.push(`Partial location overlap (${candidate.location_area})`);
    } else {
      missingInformation.push("Confirm whether item moved between campus areas");
    }

    // 5. Temporal proximity (within 7 days gets boost, > 45 days small penalty)
    const candTime = new Date(candidate.occurred_at).getTime();
    if (!Number.isNaN(targetTime) && !Number.isNaN(candTime)) {
      const diffDays = Math.abs(targetTime - candTime) / (1000 * 60 * 60 * 24);
      if (diffDays <= 3) {
        score += 10;
        matchedSignals.push("Reported within 3 days of each other");
      } else if (diffDays <= 14) {
        score += 5;
      } else if (diffDays > 45) {
        score -= 5;
        discrepancies.push("More than 45 days apart");
      }
    }

    // 6. Title, description, visual evidence & distinctive features overlap
    const targetVisual = target.visual_analysis
      ? `${target.visual_analysis.summary ?? ""} ${(target.visual_analysis.visibleFeatures ?? []).join(" ")}`
      : "";
    const candidateVisual = candidate.visual_analysis
      ? `${candidate.visual_analysis.summary ?? ""} ${(candidate.visual_analysis.visibleFeatures ?? []).join(" ")}`
      : "";

    const textOverlap = tokenOverlapRatio(
      `${target.title} ${target.description} ${targetFeatures.join(" ")} ${targetVisual}`,
      `${candidate.title} ${candidate.description} ${(candidate.distinctive_features ?? []).join(" ")} ${candidateVisual}`
    );
    if (textOverlap >= 0.2) {
      const textPoints = Math.min(22, Math.round(textOverlap * 35));
      score += textPoints;
      matchedSignals.push("Overlapping item keywords/identifying features");
    }

    const clamped = Math.max(0, Math.min(100, Math.round(score)));
    if (clamped >= 22) {
      scored.push({
        row: candidate,
        heuristicScore: clamped,
        matchedSignals,
        discrepancies,
        missingInformation,
      });
    }
  }

  return scored
    .sort((a, b) => b.heuristicScore - a.heuristicScore)
    .slice(0, limit);
}

function toMatchCandidateInput(row: ReportMatchRow): MatchCandidateInput {
  const visualFeatures = row.visual_analysis?.visibleFeatures ?? [];
  const combinedFeatures = Array.from(
    new Set([...(row.distinctive_features ?? []), ...visualFeatures])
  );
  const visualNote = row.visual_analysis?.summary
    ? ` [Visual evidence: ${row.visual_analysis.summary}]`
    : "";

  return {
    id: row.id,
    reportType: row.report_type,
    title: row.title,
    description: `${row.description}${visualNote}`,
    category: row.category,
    color: row.color ?? (row.visual_analysis?.color || undefined),
    brand: row.brand ?? (row.visual_analysis?.brand || undefined),
    distinctiveFeatures: combinedFeatures,
    locationArea: row.location_area,
    locationLandmark: row.location_landmark ?? undefined,
    occurredAt: row.occurred_at,
  };
}

interface DbPotentialMatchRow {
  id: string;
  lost_item_id: string;
  found_item_id: string;
  score: number;
  confidence: MatchConfidence;
  matched_attributes: string[] | null;
  conflicting_attributes: string[] | null;
  missing_information?: string[] | null;
  reasoning: string;
  recommended_action?: string | null;
  status: MatchStatus;
  created_at: string;
}

export function mapDbMatchRow(row: DbPotentialMatchRow): PotentialMatch {
  return {
    id: row.id,
    lostItemId: row.lost_item_id,
    foundItemId: row.found_item_id,
    score: row.score,
    confidence: row.confidence,
    matchedAttributes: row.matched_attributes ?? [],
    conflictingAttributes: row.conflicting_attributes ?? [],
    missingInformation: row.missing_information ?? [],
    reasoning: row.reasoning,
    recommendedAction: row.recommended_action ?? undefined,
    status: row.status,
    createdAt: row.created_at,
  };
}

async function upsertPotentialMatchPair(
  supabase: SupabaseClient,
  pair: {
    lostItemId: string;
    foundItemId: string;
    score: number;
    confidence: MatchConfidence;
    matchedAttributes: string[];
    conflictingAttributes: string[];
    missingInformation: string[];
    reasoning: string;
    recommendedAction?: string;
  }
): Promise<PotentialMatch | null> {
  // Check existing pair to prevent duplicates
  const { data: existing } = await supabase
    .from("potential_matches")
    .select("*")
    .eq("lost_item_id", pair.lostItemId)
    .eq("found_item_id", pair.foundItemId)
    .maybeSingle();

  if (existing) {
    const existingRow = existing as DbPotentialMatchRow;
    // Do not overwrite confirmed or dismissed human decisions
    if (existingRow.status !== "pending_review") {
      return mapDbMatchRow(existingRow);
    }

    const updatePayloadFull = {
      score: pair.score,
      confidence: pair.confidence,
      matched_attributes: pair.matchedAttributes,
      conflicting_attributes: pair.conflictingAttributes,
      missing_information: pair.missingInformation,
      reasoning: pair.reasoning,
      recommended_action: pair.recommendedAction ?? null,
    };

    const { data: updated, error: updateErr } = await supabase
      .from("potential_matches")
      .update(updatePayloadFull)
      .eq("id", existingRow.id)
      .select()
      .single();

    if (!updateErr && updated) {
      return mapDbMatchRow(updated as DbPotentialMatchRow);
    }

    // Fallback if new columns haven't been migrated yet
    const { data: fallbackUpdated } = await supabase
      .from("potential_matches")
      .update({
        score: pair.score,
        confidence: pair.confidence,
        matched_attributes: pair.matchedAttributes,
        conflicting_attributes: pair.conflictingAttributes,
        reasoning: pair.reasoning,
      })
      .eq("id", existingRow.id)
      .select()
      .single();

    return fallbackUpdated
      ? mapDbMatchRow(fallbackUpdated as DbPotentialMatchRow)
      : mapDbMatchRow(existingRow);
  }

  const insertPayloadFull = {
    lost_item_id: pair.lostItemId,
    found_item_id: pair.foundItemId,
    score: pair.score,
    confidence: pair.confidence,
    matched_attributes: pair.matchedAttributes,
    conflicting_attributes: pair.conflictingAttributes,
    missing_information: pair.missingInformation,
    reasoning: pair.reasoning,
    recommended_action: pair.recommendedAction ?? null,
    status: "pending_review",
  };

  const { data: inserted, error: insertErr } = await supabase
    .from("potential_matches")
    .insert(insertPayloadFull)
    .select()
    .single();

  if (!insertErr && inserted) {
    return mapDbMatchRow(inserted as DbPotentialMatchRow);
  }

  // Fallback if new columns haven't been migrated yet
  const { data: fallbackInserted } = await supabase
    .from("potential_matches")
    .insert({
      lost_item_id: pair.lostItemId,
      found_item_id: pair.foundItemId,
      score: pair.score,
      confidence: pair.confidence,
      matched_attributes: pair.matchedAttributes,
      conflicting_attributes: pair.conflictingAttributes,
      reasoning: pair.reasoning,
      status: "pending_review",
    })
    .select()
    .single();

  return fallbackInserted
    ? mapDbMatchRow(fallbackInserted as DbPotentialMatchRow)
    : null;
}

export async function runAutomaticMatchingForReport(
  supabase: SupabaseClient,
  target: ReportMatchRow
): Promise<{
  ran: boolean;
  shortlistedCount: number;
  matchesCreated: number;
  topMatchScore: number | null;
  matches: PotentialMatch[];
  note?: string;
}> {
  const oppositeType: ReportType =
    target.report_type === "lost" ? "found" : "lost";

  let poolData: unknown[] | null = null;
  let poolErr: { message: string } | null = null;

  const fullPoolRes = await supabase
    .from("reports")
    .select(
      "id, report_type, title, description, category, color, brand, distinctive_features, visual_analysis, location_area, location_landmark, occurred_at, status"
    )
    .eq("report_type", oppositeType)
    .in("status", ["open", "investigating", "matched"])
    .order("created_at", { ascending: false })
    .limit(60);

  if (fullPoolRes.error) {
    const fallbackRes = await supabase
      .from("reports")
      .select(
        "id, report_type, title, description, category, color, brand, distinctive_features, location_area, location_landmark, occurred_at, status"
      )
      .eq("report_type", oppositeType)
      .in("status", ["open", "investigating", "matched"])
      .order("created_at", { ascending: false })
      .limit(60);
    poolData = fallbackRes.data;
    poolErr = fallbackRes.error;
  } else {
    poolData = fullPoolRes.data;
  }

  if (poolErr || !Array.isArray(poolData) || poolData.length === 0) {
    return {
      ran: true,
      shortlistedCount: 0,
      matchesCreated: 0,
      topMatchScore: null,
      matches: [],
      note: `No active ${oppositeType} reports to compare yet.`,
    };
  }

  const shortlisted = shortlistOppositeCandidates(
    target,
    poolData as ReportMatchRow[],
    6
  );

  if (shortlisted.length === 0) {
    return {
      ran: true,
      shortlistedCount: 0,
      matchesCreated: 0,
      topMatchScore: null,
      matches: [],
      note: "No opposite-type reports met the initial attribute shortlist threshold.",
    };
  }

  interface ScoredCandidate {
    candidateRow: ReportMatchRow;
    score: number;
    confidence: MatchConfidence;
    matchedAttributes: string[];
    conflictingAttributes: string[];
    missingInformation: string[];
    reasoning: string;
    recommendedAction: string;
  }

  let scoredResults: ScoredCandidate[] = [];
  let note: string | undefined;

  if (isGeminiConfigured()) {
    try {
      const targetQuery = [
        `Type: ${target.report_type.toUpperCase()}`,
        `Title: ${target.title}`,
        `Category: ${target.category}`,
        target.brand ? `Brand: ${target.brand}` : "",
        target.color ? `Color: ${target.color}` : "",
        target.distinctive_features?.length
          ? `Distinctive Features: ${target.distinctive_features.join(", ")}`
          : "",
        target.visual_analysis?.visibleFeatures?.length
          ? `Visual Features: ${target.visual_analysis.visibleFeatures.join(", ")}`
          : "",
        target.visual_analysis?.summary
          ? `Visual Summary: ${target.visual_analysis.summary}`
          : "",
        `Location: ${target.location_area}${target.location_landmark ? ` (${target.location_landmark})` : ""}`,
        `Occurred At: ${target.occurred_at}`,
        `Description: ${target.description}`,
      ]
        .filter(Boolean)
        .join("\n");

      const analysis = await runSemanticMatchAnalysis(
        targetQuery,
        shortlisted.map((s) => toMatchCandidateInput(s.row))
      );

      for (const cand of analysis.candidates) {
        const matchedShortlist = shortlisted.find(
          (s) => s.row.id === cand.candidateReportId
        );
        if (!matchedShortlist) continue;
        scoredResults.push({
          candidateRow: matchedShortlist.row,
          score: cand.score,
          confidence: cand.confidence,
          matchedAttributes: cand.matchingSignals,
          conflictingAttributes: cand.discrepancies,
          missingInformation: cand.missingInformation,
          reasoning: cand.rationale,
          recommendedAction:
            cand.recommendedAction ??
            "Verify ownership using distinguishing attributes before handover.",
        });
      }
    } catch {
      note =
        "Gemini semantic ranker timed out or was unavailable; used deterministic attribute scoring.";
    }
  } else {
    note =
      "Gemini API key not configured; used deterministic attribute scoring.";
  }

  // Fallback to deterministic shortlist scoring if Gemini produced no results or failed
  if (scoredResults.length === 0) {
    scoredResults = shortlisted.map((s) => {
      const confidence: MatchConfidence =
        s.heuristicScore >= 75
          ? "high"
          : s.heuristicScore >= 45
            ? "medium"
            : "low";
      return {
        candidateRow: s.row,
        score: s.heuristicScore,
        confidence,
        matchedAttributes: s.matchedSignals,
        conflictingAttributes: s.discrepancies,
        missingInformation: s.missingInformation,
        reasoning: `Shortlisted by category, location, and attribute overlap (${s.heuristicScore}% similarity; unverified).`,
        recommendedAction:
          "Run ownership verification questions to confirm distinguishing details.",
      };
    });
  }

  const qualifying = scoredResults
    .filter((r) => r.score >= 35)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const persistedMatches: PotentialMatch[] = [];
  const reportIdsToMarkMatched = new Set<string>();

  for (const item of qualifying) {
    const lostItemId =
      target.report_type === "lost" ? target.id : item.candidateRow.id;
    const foundItemId =
      target.report_type === "found" ? target.id : item.candidateRow.id;

    const saved = await upsertPotentialMatchPair(supabase, {
      lostItemId,
      foundItemId,
      score: item.score,
      confidence: item.confidence,
      matchedAttributes: item.matchedAttributes,
      conflictingAttributes: item.conflictingAttributes,
      missingInformation: item.missingInformation,
      reasoning: item.reasoning,
      recommendedAction: item.recommendedAction,
    });

    if (saved) {
      persistedMatches.push(saved);
      if (item.score >= 55) {
        reportIdsToMarkMatched.add(lostItemId);
        reportIdsToMarkMatched.add(foundItemId);
      }
    }
  }

  if (reportIdsToMarkMatched.size > 0) {
    await supabase
      .from("reports")
      .update({ status: "matched", updated_at: new Date().toISOString() })
      .in("id", Array.from(reportIdsToMarkMatched))
      .eq("status", "open");
  }

  const topMatchScore =
    persistedMatches.length > 0
      ? Math.max(...persistedMatches.map((m) => m.score))
      : null;

  return {
    ran: true,
    shortlistedCount: shortlisted.length,
    matchesCreated: persistedMatches.length,
    topMatchScore,
    matches: persistedMatches,
    note,
  };
}
