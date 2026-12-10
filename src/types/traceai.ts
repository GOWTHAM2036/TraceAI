export type ItemCategory =
  | "electronics"
  | "documents"
  | "accessories"
  | "bags"
  | "keys"
  | "clothing"
  | "other";

export type ReportType = "lost" | "found";

export type ReportStatus =
  | "open"
  | "investigating"
  | "matched"
  | "resolved"
  | "archived";

export type MatchConfidence = "high" | "medium" | "low";

export type MatchStatus = "pending_review" | "confirmed" | "dismissed";

export interface ItemLocation {
  area: string;
  buildingOrLandmark?: string;
  city?: string;
}

export interface VisualAnalysisResult {
  title: string;
  category: ItemCategory;
  color: string;
  brand: string;
  visibleFeatures: string[];
  summary: string;
  privacyWarnings: string[];
  confidenceNote: string;
  modelUsed: string;
}

export interface BaseItemReport {
  id: string;
  reportType: ReportType;
  title: string;
  description: string;
  category: ItemCategory;
  color?: string;
  brand?: string;
  distinctiveFeatures: string[];
  visualAnalysis?: VisualAnalysisResult;
  location: ItemLocation;
  occurredAt: string;
  imageUrls: string[];
  /** Masked contact for public display (e.g. a***@niat.edu) */
  maskedContact?: string;
  hasContact?: boolean;
  /** Only populated in authorized server contexts, never in public list responses */
  reporterContact?: string;
  hasPrivateClues?: boolean;
  status: ReportStatus;
  createdAt: string;
  updatedAt: string;
}

export interface LostItemReport extends BaseItemReport {
  reportType: "lost";
  rewardOffered?: string;
  lastSeenContext?: string;
}

export interface FoundItemReport extends BaseItemReport {
  reportType: "found";
  handoverLocation?: string;
  isHeldSafely: boolean;
}

export type ItemReport = LostItemReport | FoundItemReport;

export interface CreateReportPayload {
  reportType: ReportType;
  title: string;
  description: string;
  category: ItemCategory;
  color?: string;
  brand?: string;
  distinctiveFeatures?: string[];
  privateAttributes?: string[];
  visualAnalysis?: VisualAnalysisResult;
  locationArea: string;
  locationLandmark?: string;
  occurredAt: string;
  imageUrls?: string[];
  reporterContact?: string;
  handoverLocation?: string;
  rewardOffered?: string;
  allowDuplicate?: boolean;
}

export interface PotentialMatch {
  id: string;
  lostItemId: string;
  foundItemId: string;
  score: number; // 0 to 100 (AI similarity score, NOT verified ownership)
  confidence: MatchConfidence;
  matchedAttributes: string[];
  conflictingAttributes: string[];
  missingInformation: string[];
  reasoning: string;
  recommendedAction?: string;
  status: MatchStatus;
  createdAt: string;
}

export interface MatchReportSummary {
  id: string;
  reportType: ReportType;
  title: string;
  description: string;
  category: ItemCategory;
  color?: string;
  brand?: string;
  distinctiveFeatures: string[];
  location: ItemLocation;
  occurredAt: string;
  imageUrls: string[];
  status: ReportStatus;
  handoverLocation?: string;
  maskedContact?: string;
}

export interface EnrichedPotentialMatch extends PotentialMatch {
  lostItem?: MatchReportSummary;
  foundItem?: MatchReportSummary;
}

export interface CreateReportResponse {
  report: ItemReport;
  matching: {
    ran: boolean;
    shortlistedCount: number;
    matchesCreated: number;
    topMatchScore: number | null;
    matches: PotentialMatch[];
    note?: string;
  };
}

export interface InvestigationCandidate {
  candidateReportId: string;
  reportType?: ReportType;
  title: string;
  score: number;
  confidence: MatchConfidence;
  matchingSignals: string[];
  discrepancies: string[];
  missingInformation: string[];
  recommendedAction?: string;
  rationale: string;
}

export interface InvestigationResult {
  id: string;
  targetReportId?: string;
  targetReportType?: ReportType;
  querySummary: string;
  summary: string;
  candidates: InvestigationCandidate[];
  recommendedNextSteps: string[];
  modelUsed: string;
  createdAt: string;
  stagesExecuted?: string[];
}

export interface VerificationQuestion {
  id: string;
  prompt: string;
  hint?: string;
}

export interface VerificationChallengeResponse {
  claimId: string;
  foundReportId: string;
  foundItemTitle: string;
  challengeToken: string;
  questions: VerificationQuestion[];
  modelUsed: string;
}

export interface ClaimEvidenceItem {
  questionId: string;
  question: string;
  claimantAnswer: string;
  alignment: "match" | "partial" | "mismatch";
  note: string;
}

export type ClaimVerdict =
  | "likely_owner"
  | "needs_human_review"
  | "insufficient_evidence";

export interface ClaimAssessmentResult {
  claimId: string;
  foundReportId: string;
  lostReportId?: string;
  matchId?: string;
  claimantName: string;
  assessmentScore: number;
  verdict: ClaimVerdict;
  summary: string;
  evidenceBreakdown: ClaimEvidenceItem[];
  requiresHumanConfirmation: true;
  confirmationToken: string;
  modelUsed: string;
}

export interface ClaimConfirmationResult {
  claimId: string;
  decision: "confirm_recovery" | "reject";
  confirmedBy: string;
  confirmedAt: string;
  foundReportId: string;
  lostReportId?: string;
  matchId?: string;
  handoverLocation?: string;
  releasedContact?: string;
}

export interface ServiceHealth {
  ok: boolean;
  environment: string;
  services: {
    supabase: {
      configured: boolean;
    };
    gemini: {
      configured: boolean;
      model: string;
    };
  };
  timestamp: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}
