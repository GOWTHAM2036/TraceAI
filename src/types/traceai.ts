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

export interface BaseItemReport {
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
  reporterContact?: string;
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
  locationArea: string;
  locationLandmark?: string;
  occurredAt: string;
  reporterContact?: string;
  handoverLocation?: string;
  rewardOffered?: string;
}

export interface PotentialMatch {
  id: string;
  lostItemId: string;
  foundItemId: string;
  score: number; // 0 to 100
  confidence: MatchConfidence;
  matchedAttributes: string[];
  reasoning: string;
  status: MatchStatus;
  createdAt: string;
}

export interface InvestigationCandidate {
  candidateReportId: string;
  title: string;
  score: number;
  confidence: MatchConfidence;
  matchingSignals: string[];
  discrepancies: string[];
  rationale: string;
}

export interface InvestigationResult {
  id: string;
  targetReportId?: string;
  querySummary: string;
  summary: string;
  candidates: InvestigationCandidate[];
  recommendedNextSteps: string[];
  modelUsed: string;
  createdAt: string;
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
