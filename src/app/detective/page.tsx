"use client";

import { Suspense, useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  HelpCircle,
  History,
  MapPin,
  Palette,
  RefreshCw,
  SearchCode,
  ShieldCheck,
  Sparkles,
  Tag,
  XCircle,
} from "lucide-react";
import { fetchMatches } from "@/lib/reports-client";
import type {
  ApiResponse,
  EnrichedPotentialMatch,
  InvestigationResult,
  MatchConfidence,
} from "@/types/traceai";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Textarea } from "@/components/ui/FormField";
import { PageHeader } from "@/components/ui/PageHeader";
import { OwnershipVerificationModal } from "@/components/verification/OwnershipVerificationModal";

const SAMPLE_PROMPTS = [
  "Black Samsung Galaxy S24 with clear case lost near NIAT Library",
  "Found silver Sony headphones near Auditorium C",
  "Navy blue Herschel backpack with brown leather straps lost in Cafeteria Block B",
];

const CONFIDENCE_VARIANT: Record<
  MatchConfidence,
  "found" | "warning" | "neutral"
> = {
  high: "found",
  medium: "warning",
  low: "neutral",
};

const CONFIDENCE_BAR_COLOR: Record<MatchConfidence, string> = {
  high: "bg-[#10B981]",
  medium: "bg-[#F59E0B]",
  low: "bg-zinc-400",
};

interface ExtractedAttributes {
  item: string;
  brand: string;
  color: string;
  location: string;
  marks: string;
}

const KNOWN_BRANDS = [
  "Apple",
  "Samsung",
  "Sony",
  "Dell",
  "HP",
  "Lenovo",
  "Bose",
  "JBL",
  "Herschel",
  "Fossil",
  "Ray-Ban",
  "OnePlus",
  "Google",
  "Logitech",
  "Nike",
];

const KNOWN_COLORS = [
  "Black",
  "White",
  "Silver",
  "Gray",
  "Grey",
  "Blue",
  "Navy",
  "Red",
  "Gold",
  "Brown",
  "Green",
];

function extractQueryAttributes(query: string): ExtractedAttributes {
  const lower = query.toLowerCase();

  const brand =
    KNOWN_BRANDS.find((b) => lower.includes(b.toLowerCase())) ?? "Unspecified";

  const color =
    KNOWN_COLORS.find((c) => new RegExp(`\\b${c.toLowerCase()}\\b`).test(lower)) ??
    "Unspecified";

  const locationMatch = query.match(
    /(?:near|at|in|by|outside|inside)\s+([A-Za-z0-9\s\-&']+?)(?=\s+(?:around|with|on|yesterday|today|this|last)|[,.]|$)/i
  );
  const location = locationMatch ? locationMatch[1].trim() : "Unspecified";

  const withMatch = query.match(
    /\bwith\s+([A-Za-z0-9\s\-'&]+?)(?=\s+(?:lost|found|near|at|in|by|outside|inside|around|on|yesterday|today|this|last)|[,.]|$)/i
  );
  const hasMatch = query.match(
    /\bhas\s+([A-Za-z0-9\s\-'&]+?)(?=\s+(?:lost|found|near|at|in|by|outside|inside|around|on|yesterday|today|this|last)|[,.]|$)/i
  );
  const marks = withMatch?.[1]?.trim() || hasMatch?.[1]?.trim() || "None specified";

  const itemMatch = lower.match(
    /\b(galaxy\s+s\d+|iphone\s*\d*\s*\w*|macbook\s*\w*|headphones?|earbuds?|airpods?|backpack|wallet|laptop|phone|glasses|keys?|watch|charger|case|id\s*card)\b/i
  );
  const item = itemMatch
    ? itemMatch[1].replace(/\b\w/g, (ch) => ch.toUpperCase())
    : query.split(/\s+/).slice(0, 4).join(" ");

  return { item, brand, color, location, marks };
}

function DetectiveWorkspaceWithParams() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("query") ?? "";
  const targetReportId = searchParams.get("reportId") ?? undefined;

  return (
    <DetectiveWorkspace
      key={`${initialQuery}:${targetReportId ?? ""}`}
      initialQuery={initialQuery}
      targetReportId={targetReportId}
    />
  );
}

function DetectiveWorkspace({
  initialQuery,
  targetReportId,
}: {
  initialQuery: string;
  targetReportId?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [compareTitle, setCompareTitle] = useState("");
  const [compareDescription, setCompareDescription] = useState("");
  const [showCompare, setShowCompare] = useState(false);

  const [loading, setLoading] = useState(false);
  const [activeStage, setActiveStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InvestigationResult | null>(null);

  const [history, setHistory] = useState<InvestigationResult[]>([]);
  const [persistedMatches, setPersistedMatches] = useState<
    EnrichedPotentialMatch[]
  >([]);

  const [verifyTarget, setVerifyTarget] = useState<{
    foundReportId: string;
    foundItemTitle: string;
    lostReportId?: string;
    matchId?: string;
  } | null>(null);

  const loadWorkspaceData = useCallback(async () => {
    const [matchesData, historyRes] = await Promise.all([
      fetchMatches(),
      fetch("/api/detective/investigate")
        .then((r) => r.json() as Promise<ApiResponse<InvestigationResult[]>>)
        .catch(() => ({ success: false, data: [] })),
    ]);

    setPersistedMatches(matchesData);
    if (historyRes.success && Array.isArray(historyRes.data)) {
      setHistory(historyRes.data);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadWorkspaceData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadWorkspaceData]);

  async function runInvestigation() {
    if (!query.trim()) return;

    setLoading(true);
    setError(null);
    setActiveStage("Submitting investigation request to /api/detective/investigate...");

    const candidates =
      showCompare && compareTitle.trim() && compareDescription.trim()
        ? [
            {
              id: "manual-candidate-1",
              reportType: "found" as const,
              title: compareTitle.trim(),
              description: compareDescription.trim(),
            },
          ]
        : undefined;

    try {
      const res = await fetch("/api/detective/investigate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, targetReportId, candidates }),
      });

      let json: ApiResponse<InvestigationResult> | null = null;
      try {
        json = (await res.json()) as ApiResponse<InvestigationResult>;
      } catch {
        json = null;
      }
      if (!res.ok || !json?.success || !json.data) {
        setError(
          json?.error?.message ?? "Unable to run investigation at this time."
        );
        setResult(null);
      } else {
        setResult(json.data);
        void loadWorkspaceData();
      }
    } catch {
      setError(
        "Unable to reach the AI Detective service. Check your connection and try again."
      );
      setResult(null);
    } finally {
      setActiveStage(null);
      setLoading(false);
    }
  }

  async function handleInvestigate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await runInvestigation();
  }

  const extracted = result ? extractQueryAttributes(result.querySummary) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Detective"
        description="Evidence-driven semantic investigation, candidate comparison, and ownership verification."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 Columns: Query & Investigation Results */}
        <div className="space-y-6 lg:col-span-2">
          <Card className="border-[#E5E7EB]">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>Investigation Query</CardTitle>
                  <Badge variant="detective">
                    <Sparkles className="mr-1 h-3 w-3" aria-hidden="true" />
                    Gemini Engine
                  </Badge>
                </div>
                <CardDescription>
                  Describe a lost or found item to shortlist candidates, compare attributes, and identify missing clues.
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleInvestigate} className="space-y-4">
                <Textarea
                  id="detective-query"
                  label="Case Description or Clue"
                  required
                  placeholder="e.g., Lost a silver Sony WH-1000XM5 headphone case near Auditorium C around 4 PM. Has a small scratch on the zipper."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />

                <div className="space-y-1.5">
                  <p className="text-[11px] font-medium text-zinc-500">
                    Try a sample case:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SAMPLE_PROMPTS.map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => setQuery(sample)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-[#EEF2FF]/70 px-3 py-1 text-left text-xs font-medium text-indigo-800 transition-all duration-150 hover:border-indigo-300 hover:bg-[#EEF2FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6366F1]"
                      >
                        <Sparkles className="h-3 w-3 shrink-0 text-[#6366F1]" aria-hidden="true" />
                        <span className="line-clamp-1">{sample}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowCompare((prev) => !prev)}
                    className="text-xs font-medium text-zinc-700 underline underline-offset-4 transition-colors hover:text-zinc-900"
                  >
                    {showCompare
                      ? "Hide manual candidate comparison"
                      : "Compare against a specific found/lost item"}
                  </button>
                </div>

                {showCompare ? (
                  <div className="space-y-3 rounded-xl border border-[#E5E7EB] bg-zinc-50/70 p-4">
                    <Input
                      id="compare-title"
                      label="Candidate Item Title"
                      placeholder="e.g., Gray Sony wireless headphones in hard case"
                      value={compareTitle}
                      onChange={(e) => setCompareTitle(e.target.value)}
                    />
                    <Textarea
                      id="compare-description"
                      label="Candidate Item Description"
                      placeholder="e.g., Found near Main Auditorium exit at 4:30 PM, silver case with scuffed zipper."
                      value={compareDescription}
                      onChange={(e) => setCompareDescription(e.target.value)}
                    />
                  </div>
                ) : null}

                {activeStage ? (
                  <div className="flex items-center gap-2 rounded-lg border border-indigo-200 bg-[#EEF2FF]/60 px-3.5 py-2.5 text-xs font-medium text-indigo-900">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#6366F1]" aria-hidden="true" />
                    <span>{activeStage}</span>
                  </div>
                ) : null}

                {error ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-amber-900"
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {error}
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => void runInvestigation()}
                      disabled={loading}
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      Retry
                    </Button>
                  </div>
                ) : null}

                <div className="flex items-center justify-end">
                  <Button
                    type="submit"
                    disabled={loading || !query.trim()}
                    className="border-[#6366F1] bg-[#6366F1] text-white hover:bg-indigo-600 disabled:border-indigo-300 disabled:bg-indigo-300"
                  >
                    <SearchCode className="h-4 w-4" aria-hidden="true" />
                    {loading ? "Investigating..." : "Run Investigation"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {result && extracted ? (
            <div className="space-y-5">
              {/* Investigation Summary + Real Stages Executed */}
              <Card>
                <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>Investigation Summary</CardTitle>
                    <CardDescription>
                      Completed {new Date(result.createdAt).toLocaleString()}
                    </CardDescription>
                  </div>
                  <Badge variant="detective">{result.modelUsed}</Badge>
                </CardHeader>
                <CardContent className="space-y-4">
                  {result.stagesExecuted && result.stagesExecuted.length > 0 ? (
                    <div className="rounded-lg border border-[#E5E7EB] bg-zinc-50/70 p-3">
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        Execution Log (Actual Steps)
                      </p>
                      <ul className="space-y-1 text-xs text-zinc-700">
                        {result.stagesExecuted.map((stage, i) => (
                          <li key={i} className="flex items-center gap-1.5">
                            <CheckCircle2 className="h-3 w-3 shrink-0 text-[#10B981]" aria-hidden="true" />
                            <span>{stage}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {/* Extracted Attributes Pills */}
                  <div className="rounded-xl border border-indigo-100 bg-[#EEF2FF]/50 p-3.5">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                      Extracted Identifying Signals
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-xs text-zinc-700">
                        <Tag className="h-3 w-3 text-[#6366F1]" aria-hidden="true" />
                        <span className="font-medium text-zinc-500">Item:</span>
                        <span className="font-semibold text-zinc-900">{extracted.item}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-xs text-zinc-700">
                        <Sparkles className="h-3 w-3 text-[#6366F1]" aria-hidden="true" />
                        <span className="font-medium text-zinc-500">Brand:</span>
                        <span className="font-semibold text-zinc-900">{extracted.brand}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-xs text-zinc-700">
                        <Palette className="h-3 w-3 text-[#6366F1]" aria-hidden="true" />
                        <span className="font-medium text-zinc-500">Color:</span>
                        <span className="font-semibold text-zinc-900">{extracted.color}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-xs text-zinc-700">
                        <MapPin className="h-3 w-3 text-[#6366F1]" aria-hidden="true" />
                        <span className="font-medium text-zinc-500">Location:</span>
                        <span className="font-semibold text-zinc-900">{extracted.location}</span>
                      </span>
                    </div>
                  </div>

                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-800">
                    {result.summary}
                  </p>

                  {result.recommendedNextSteps.length > 0 ? (
                    <div className="border-t border-zinc-100 pt-3">
                      <p className="text-xs font-semibold text-zinc-700">
                        Recommended Next Actions
                      </p>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-zinc-600">
                        {result.recommendedNextSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </CardContent>
              </Card>

              {/* Ranked Match Cards */}
              {result.candidates.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-zinc-900">
                      Ranked Candidate Matches ({result.candidates.length})
                    </h2>
                    <span className="text-xs text-zinc-500">
                      Similarity scores are unverified until ownership is confirmed
                    </span>
                  </div>

                  {result.candidates.map((cand, index) => {
                    const isRealReport =
                      cand.candidateReportId &&
                      !cand.candidateReportId.startsWith("manual-");
                    const canVerify =
                      isRealReport &&
                      (cand.reportType === "found" ||
                        (cand.reportType === "lost" &&
                          result.targetReportType === "found" &&
                          Boolean(result.targetReportId)) ||
                        (!cand.reportType && result.targetReportType !== "found"));

                    const resolvedFoundId =
                      cand.reportType === "lost" && result.targetReportType === "found"
                        ? result.targetReportId ?? cand.candidateReportId
                        : cand.candidateReportId;
                    const resolvedLostId =
                      cand.reportType === "lost"
                        ? cand.candidateReportId
                        : result.targetReportId ?? targetReportId;
                    const resolvedFoundTitle =
                      cand.reportType === "lost" && result.targetReportType === "found"
                        ? result.querySummary
                        : cand.title;

                    return (
                      <Card
                        key={`${cand.candidateReportId}-${index}`}
                        className="overflow-hidden hover:border-zinc-300 hover:shadow-sm"
                      >
                        <CardContent className="space-y-4 py-4">
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 font-mono text-[11px] font-semibold text-white">
                                  {index + 1}
                                </span>
                                <h3 className="text-sm font-semibold text-zinc-900">
                                  {cand.title}
                                </h3>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold text-zinc-900">
                                  {cand.score}% Similarity
                                </span>
                                <Badge variant={CONFIDENCE_VARIANT[cand.confidence]}>
                                  {cand.confidence} · unverified
                                </Badge>
                              </div>
                            </div>

                            <div
                              className="h-2 w-full overflow-hidden rounded-full bg-zinc-100"
                              role="progressbar"
                              aria-valuenow={cand.score}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-label={`Similarity score ${cand.score}%`}
                            >
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${CONFIDENCE_BAR_COLOR[cand.confidence]}`}
                                style={{
                                  width: `${Math.max(0, Math.min(100, cand.score))}%`,
                                }}
                              />
                            </div>
                          </div>

                          <p className="text-xs leading-relaxed text-zinc-600">
                            {cand.rationale}
                          </p>

                          {/* 3-Column Evidence Breakdown: Matching, Conflicting, Missing */}
                          <div className="grid gap-3 border-t border-zinc-100 pt-3 md:grid-cols-3">
                            <div className="rounded-lg border border-emerald-200/80 bg-[#ECFDF5]/50 p-3">
                              <p className="flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                Matching Evidence
                              </p>
                              {cand.matchingSignals.length > 0 ? (
                                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-zinc-700">
                                  {cand.matchingSignals.map((sig, idx) => (
                                    <li key={idx}>{sig}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="mt-1.5 text-xs text-zinc-400">
                                  None identified
                                </p>
                              )}
                            </div>

                            <div className="rounded-lg border border-amber-200/80 bg-[#FFFBEB]/60 p-3">
                              <p className="flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                                <XCircle className="h-3 w-3" aria-hidden="true" />
                                Conflicting Attributes
                              </p>
                              {cand.discrepancies.length > 0 ? (
                                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-zinc-700">
                                  {cand.discrepancies.map((diff, idx) => (
                                    <li key={idx}>{diff}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="mt-1.5 text-xs text-zinc-400">
                                  No conflicts noted
                                </p>
                              )}
                            </div>

                            <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
                              <p className="flex items-center gap-1 text-[11px] font-semibold text-zinc-700">
                                <HelpCircle className="h-3 w-3" aria-hidden="true" />
                                Missing Information
                              </p>
                              {cand.missingInformation &&
                              cand.missingInformation.length > 0 ? (
                                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-zinc-600">
                                  {cand.missingInformation.map((info, idx) => (
                                    <li key={idx}>{info}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="mt-1.5 text-xs text-zinc-400">
                                  No critical gaps noted
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                            <p className="text-xs text-zinc-600">
                              <span className="font-semibold text-zinc-800">
                                Next Action:
                              </span>{" "}
                              {cand.recommendedAction ??
                                "Run ownership verification questions before handover."}
                            </p>
                            {canVerify ? (
                              <Button
                                type="button"
                                size="sm"
                                onClick={() =>
                                  setVerifyTarget({
                                    foundReportId: resolvedFoundId,
                                    foundItemTitle: resolvedFoundTitle,
                                    lostReportId: resolvedLostId,
                                  })
                                }
                              >
                                <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                                Verify Ownership
                              </Button>
                            ) : null}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : (
            <EmptyState
              icon={<SearchCode className="h-5 w-5 text-[#6366F1]" aria-hidden="true" />}
              title="No active investigation"
              description="Enter an item description or pick a sample case above to run attribute extraction and semantic match scoring."
            />
          )}
        </div>

        {/* Right Column: Persisted Match Pairs & Investigation History */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Automatic Match Pairs</CardTitle>
              <CardDescription>
                Persisted database matches awaiting verification.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {persistedMatches.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  No persisted match pairs yet. Submit opposite-type reports to trigger automatic matching.
                </p>
              ) : (
                persistedMatches.slice(0, 6).map((m) => (
                  <div
                    key={m.id}
                    className="space-y-2 rounded-lg border border-[#E5E7EB] bg-zinc-50/50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-indigo-700">
                        {m.score}% Similarity
                      </span>
                      <Badge
                        variant={
                          m.status === "confirmed"
                            ? "found"
                            : m.status === "dismissed"
                              ? "neutral"
                              : "detective"
                        }
                      >
                        {m.status === "confirmed"
                          ? "Verified"
                          : m.status === "dismissed"
                            ? "Dismissed"
                            : "Pending"}
                      </Badge>
                    </div>
                    <p className="truncate font-medium text-zinc-900">
                      Lost: {m.lostItem?.title ?? m.lostItemId}
                    </p>
                    <p className="truncate font-medium text-zinc-900">
                      Found: {m.foundItem?.title ?? m.foundItemId}
                    </p>
                    {m.status === "pending_review" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        onClick={() =>
                          setVerifyTarget({
                            foundReportId: m.foundItemId,
                            foundItemTitle: m.foundItem?.title ?? "Found Item",
                            lostReportId: m.lostItemId,
                            matchId: m.id,
                          })
                        }
                      >
                        <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                        Verify Ownership
                      </Button>
                    ) : null}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-zinc-500" aria-hidden="true" />
                <CardTitle>Investigation History</CardTitle>
              </div>
              <CardDescription>
                Recent Gemini investigations saved to Supabase.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {history.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  No saved investigations yet. Run an investigation to record it here.
                </p>
              ) : (
                history.slice(0, 8).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setQuery(item.querySummary);
                      setResult(item);
                      setError(null);
                    }}
                    className="w-full rounded-lg border border-[#E5E7EB] bg-white p-2.5 text-left transition-colors hover:border-indigo-300 hover:bg-[#EEF2FF]/40"
                  >
                    <p className="line-clamp-1 text-xs font-medium text-zinc-900">
                      {item.querySummary}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {new Date(item.createdAt).toLocaleDateString()}
                      </span>
                      <span>{item.candidates.length} candidate(s)</span>
                    </div>
                  </button>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {verifyTarget ? (
        <OwnershipVerificationModal
          open={Boolean(verifyTarget)}
          foundReportId={verifyTarget.foundReportId}
          foundItemTitle={verifyTarget.foundItemTitle}
          lostReportId={verifyTarget.lostReportId}
          matchId={verifyTarget.matchId}
          onClose={() => setVerifyTarget(null)}
          onConfirmed={() => void loadWorkspaceData()}
        />
      ) : null}
    </div>
  );
}

export default function DetectivePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-16 animate-pulse rounded-lg bg-zinc-100" />
          <div className="h-56 animate-pulse rounded-xl border border-[#E5E7EB] bg-white" />
        </div>
      }
    >
      <DetectiveWorkspaceWithParams />
    </Suspense>
  );
}
