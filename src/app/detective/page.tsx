"use client";

import { useState, type FormEvent } from "react";
import { SearchCode } from "lucide-react";
import type { ApiResponse, InvestigationResult, MatchConfidence } from "@/types/traceai";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input, Textarea } from "@/components/ui/FormField";
import { PageHeader } from "@/components/ui/PageHeader";

const CONFIDENCE_VARIANT: Record<MatchConfidence, "success" | "warning" | "neutral"> = {
  high: "success",
  medium: "warning",
  low: "neutral",
};

export default function DetectivePage() {
  const [query, setQuery] = useState("");
  const [compareTitle, setCompareTitle] = useState("");
  const [compareDescription, setCompareDescription] = useState("");
  const [showCompare, setShowCompare] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InvestigationResult | null>(null);

  async function handleInvestigate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setError(null);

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
        body: JSON.stringify({ query, candidates }),
      });

      const json = (await res.json()) as ApiResponse<InvestigationResult>;
      if (!res.ok || !json.success || !json.data) {
        setError(
          json.error?.message ?? "Unable to run investigation at this time."
        );
        setResult(null);
      } else {
        setResult(json.data);
      }
    } catch {
      setError("Network error while contacting the AI Detective endpoint.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Detective"
        description="Analyze item descriptions, extract identifying signals, and run Gemini-assisted matching."
      />

      <Card>
        <CardHeader>
          <CardTitle>Investigation Query</CardTitle>
          <CardDescription>
            Describe a lost or found item in plain language. Requests are
            processed server-side via the Gemini API.
          </CardDescription>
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

            <div>
              <button
                type="button"
                onClick={() => setShowCompare((prev) => !prev)}
                className="text-xs font-medium text-zinc-700 underline underline-offset-4 hover:text-zinc-900"
              >
                {showCompare
                  ? "Hide candidate comparison"
                  : "Compare against a specific found/lost item"}
              </button>
            </div>

            {showCompare ? (
              <div className="space-y-3 rounded-md border border-zinc-200 bg-zinc-50/70 p-4">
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

            {error ? (
              <div
                role="alert"
                className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
              >
                {error}
              </div>
            ) : null}

            <div className="flex items-center justify-end">
              <Button type="submit" disabled={loading || !query.trim()}>
                {loading ? "Investigating..." : "Run Investigation"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {result ? (
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Investigation Summary</CardTitle>
                <CardDescription>
                  Generated at {new Date(result.createdAt).toLocaleString()}
                </CardDescription>
              </div>
              <Badge variant="info">{result.modelUsed}</Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-800">
                {result.summary}
              </p>

              {result.recommendedNextSteps.length > 0 ? (
                <div className="border-t border-zinc-100 pt-3">
                  <p className="text-xs font-semibold text-zinc-700">
                    Recommended Next Steps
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

          {result.candidates.length > 0 ? (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-zinc-900">
                Candidate Matches ({result.candidates.length})
              </h2>
              {result.candidates.map((cand) => (
                <Card key={cand.candidateReportId}>
                  <CardContent className="space-y-3 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-medium text-zinc-900">
                        {cand.title}
                      </h3>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-zinc-900">
                          {cand.score}% match
                        </span>
                        <Badge variant={CONFIDENCE_VARIANT[cand.confidence]}>
                          {cand.confidence}
                        </Badge>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-zinc-600">
                      {cand.rationale}
                    </p>

                    <div className="grid gap-3 border-t border-zinc-100 pt-3 sm:grid-cols-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                          Supporting Evidence
                        </p>
                        {cand.matchingSignals.length > 0 ? (
                          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-zinc-600">
                            {cand.matchingSignals.map((sig, idx) => (
                              <li key={idx}>{sig}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1 text-xs text-zinc-400">None identified</p>
                        )}
                      </div>

                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                          Conflicting Attributes
                        </p>
                        {cand.discrepancies.length > 0 ? (
                          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-zinc-600">
                            {cand.discrepancies.map((diff, idx) => (
                              <li key={idx}>{diff}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1 text-xs text-zinc-400">No conflicts noted</p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <EmptyState
          icon={<SearchCode className="h-5 w-5" aria-hidden="true" />}
          title="No active investigation"
          description="Enter an item description above to run attribute extraction and semantic match scoring."
        />
      )}
    </div>
  );
}
