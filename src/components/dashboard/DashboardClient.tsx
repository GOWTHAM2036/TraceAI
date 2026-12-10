"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  FileSearch,
  FolderKanban,
  MapPin,
  PackageCheck,
  SearchCode,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { REPORT_STATUS_LABELS } from "@/lib/constants";
import {
  fetchMatches,
  fetchReportsWithFallback,
  loadSampleReports,
  REPORTS_UPDATED_EVENT,
} from "@/lib/reports-client";
import type { EnrichedPotentialMatch, ItemReport } from "@/types/traceai";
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
import { PageHeader } from "@/components/ui/PageHeader";
import { OwnershipVerificationModal } from "@/components/verification/OwnershipVerificationModal";

interface DashboardClientProps {
  supabaseReady: boolean;
  geminiReady: boolean;
}

export function DashboardClient({
  supabaseReady,
  geminiReady,
}: DashboardClientProps) {
  const [reports, setReports] = useState<ItemReport[]>([]);
  const [matches, setMatches] = useState<EnrichedPotentialMatch[]>([]);
  const [dataSource, setDataSource] = useState<"supabase" | "demo">("supabase");
  const [loading, setLoading] = useState(true);
  const [loadingSample, setLoadingSample] = useState(false);

  const [verifyTarget, setVerifyTarget] = useState<{
    foundReportId: string;
    foundItemTitle: string;
    lostReportId?: string;
    matchId?: string;
  } | null>(null);

  const refreshDashboard = useCallback(async () => {
    const [reportRes, matchRes] = await Promise.all([
      fetchReportsWithFallback(),
      fetchMatches(),
    ]);
    setReports(reportRes.reports);
    setDataSource(reportRes.source);
    setMatches(matchRes);
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshDashboard();
    }, 0);
    const handler = () => {
      void refreshDashboard();
    };
    window.addEventListener(REPORTS_UPDATED_EVENT, handler);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(REPORTS_UPDATED_EVENT, handler);
    };
  }, [refreshDashboard]);

  async function handleLoadSampleData() {
    setLoadingSample(true);
    try {
      await loadSampleReports();
      await refreshDashboard();
    } finally {
      setLoadingSample(false);
    }
  }

  const activeLostCount = reports.filter(
    (r) => r.reportType === "lost" && r.status !== "resolved" && r.status !== "archived"
  ).length;
  const activeFoundCount = reports.filter(
    (r) => r.reportType === "found" && r.status !== "resolved" && r.status !== "archived"
  ).length;
  const pendingMatches = matches.filter((m) => m.status === "pending_review");
  const pendingMatchCount =
    pendingMatches.length > 0
      ? pendingMatches.length
      : reports.filter((r) => r.status === "matched").length;
  const resolvedCount = reports.filter((r) => r.status === "resolved").length;

  const metrics = [
    {
      label: "Active Lost Reports",
      value: loading ? "—" : String(activeLostCount),
      note: "Awaiting owner match",
      icon: FileSearch,
      iconWrap: "bg-[#FFFBEB] text-[#F59E0B] border-amber-200/80",
    },
    {
      label: "Active Found Reports",
      value: loading ? "—" : String(activeFoundCount),
      note: "Logged for verification",
      icon: PackageCheck,
      iconWrap: "bg-[#ECFDF5] text-[#10B981] border-emerald-200/80",
    },
    {
      label: "Pending Match Pairs",
      value: loading ? "—" : String(pendingMatchCount),
      note: "AI similarity (unverified)",
      icon: Sparkles,
      iconWrap: "bg-[#EEF2FF] text-[#6366F1] border-indigo-200/80",
    },
    {
      label: "Verified Recoveries",
      value: loading ? "—" : String(resolvedCount),
      note: "Human-confirmed handovers",
      icon: CheckCircle2,
      iconWrap: "bg-zinc-100 text-zinc-700 border-[#E5E7EB]",
    },
  ];

  const recentReports = reports.slice(0, 4);
  const topPendingMatches = pendingMatches.slice(0, 3);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Monitor lost-and-found reports, automatic AI match pairs, and human-verified recoveries."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {dataSource === "demo" ? (
              <Badge variant="warning">Demo Dataset (Local)</Badge>
            ) : null}
            <Link
              href="/report-lost"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-amber-300 bg-[#FFFBEB] px-3.5 text-sm font-medium text-amber-900 transition-all duration-200 hover:border-amber-400 hover:bg-amber-100/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
            >
              <FileSearch className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
              Report Lost
            </Link>
            <Link
              href="/report-found"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-zinc-900 bg-zinc-900 px-3.5 text-sm font-medium text-white transition-all duration-200 hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
            >
              <PackageCheck className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
              Report Found
            </Link>
          </div>
        }
      />

      {/* KPI Stat Cards */}
      <section aria-label="Case metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Card
              key={metric.label}
              className="group relative overflow-hidden hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md"
            >
              <CardContent className="py-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium text-zinc-500">
                    {metric.label}
                  </p>
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${metric.iconWrap} transition-transform duration-200 group-hover:scale-105`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-zinc-900">
                  {metric.value}
                </p>
                <p className="mt-1 text-[11px] text-zinc-500">{metric.note}</p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* Top Automatic Match Pairs (when present in DB) */}
      {topPendingMatches.length > 0 ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle>Automatic Match Candidates</CardTitle>
                <Badge variant="detective">Similarity ≠ Verified Ownership</Badge>
              </div>
              <CardDescription>
                Cross-referenced lost &amp; found pairs awaiting ownership verification.
              </CardDescription>
            </div>
            <Link
              href="/detective"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-900"
            >
              AI Detective
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-3">
            {topPendingMatches.map((match) => (
              <div
                key={match.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-zinc-50/50 p-3.5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-indigo-700">
                      {match.score}% Similarity
                    </span>
                    <Badge variant={match.confidence === "high" ? "found" : "warning"}>
                      {match.confidence} · unverified
                    </Badge>
                  </div>
                  <div className="space-y-1 text-xs">
                    <p className="truncate font-medium text-zinc-900">
                      <span className="text-amber-700">Lost:</span>{" "}
                      {match.lostItem?.title ?? match.lostItemId}
                    </p>
                    <p className="truncate font-medium text-zinc-900">
                      <span className="text-emerald-700">Found:</span>{" "}
                      {match.foundItem?.title ?? match.foundItemId}
                    </p>
                  </div>
                  <p className="line-clamp-2 text-[11px] text-zinc-600">
                    {match.reasoning}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      setVerifyTarget({
                        foundReportId: match.foundItemId,
                        foundItemTitle:
                          match.foundItem?.title ?? "Found Item",
                        lostReportId: match.lostItemId,
                        matchId: match.id,
                      })
                    }
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                    Verify Ownership
                  </Button>
                  <Link
                    href={`/detective?query=${encodeURIComponent(
                      match.lostItem?.title ?? ""
                    )}&reportId=${encodeURIComponent(match.lostItemId)}`}
                    className="inline-flex h-8 items-center rounded-md border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                  >
                    Compare
                  </Link>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Recent Activity & System Status */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>
                Incoming lost &amp; found filings and automatic matching status.
              </CardDescription>
            </div>
            {recentReports.length > 0 ? (
              <Link
                href="/my-reports"
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 transition-colors hover:text-zinc-900"
              >
                View all
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            ) : null}
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-16 animate-pulse rounded-lg border border-[#E5E7EB] bg-zinc-50"
                  />
                ))}
              </div>
            ) : recentReports.length === 0 ? (
              <EmptyState
                icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
                title="No reports filed yet"
                description="Submit a lost or found item report to start automatic cross-matching, or load the labeled demonstration dataset."
                action={
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <Link
                      href="/report-lost"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-amber-300 bg-[#FFFBEB] px-3 text-xs font-medium text-amber-900 transition-colors hover:bg-amber-100/80"
                    >
                      <FileSearch className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                      Report a Lost Item
                    </Link>
                    <Link
                      href="/report-found"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-emerald-300 bg-[#ECFDF5] px-3 text-xs font-medium text-emerald-900 transition-colors hover:bg-emerald-100/80"
                    >
                      <PackageCheck className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                      Log a Found Item
                    </Link>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleLoadSampleData()}
                      disabled={loadingSample}
                    >
                      <Sparkles className="h-3.5 w-3.5 text-[#6366F1]" aria-hidden="true" />
                      {loadingSample ? "Loading Demo..." : "Load Demo Dataset"}
                    </Button>
                  </div>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {recentReports.map((report) => (
                  <div
                    key={report.id}
                    className="flex flex-col justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-zinc-50/40 px-3.5 py-3 transition-all duration-200 hover:border-zinc-300 hover:bg-white sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={report.reportType === "lost" ? "lost" : "found"}>
                          {report.reportType === "lost" ? "LOST" : "FOUND"}
                        </Badge>
                        <span className="truncate text-sm font-medium text-zinc-900">
                          {report.title}
                        </span>
                      </div>
                      <p className="flex items-center gap-1.5 text-xs text-zinc-500">
                        <MapPin className="h-3 w-3 shrink-0 text-zinc-400" aria-hidden="true" />
                        <span className="truncate">
                          {report.location.area}
                          {report.location.buildingOrLandmark
                            ? ` · ${report.location.buildingOrLandmark}`
                            : ""}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge
                        variant={
                          report.status === "matched"
                            ? "detective"
                            : report.status === "resolved"
                              ? "success"
                              : "neutral"
                        }
                      >
                        {REPORT_STATUS_LABELS[report.status] ?? report.status}
                      </Badge>
                      <Link
                        href={`/detective?query=${encodeURIComponent(
                          `${report.title} - ${report.description}`
                        )}&reportId=${encodeURIComponent(report.id)}`}
                        className="rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:border-indigo-200 hover:bg-[#EEF2FF] hover:text-indigo-700"
                      >
                        Investigate
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>System Status</CardTitle>
              <CardDescription>
                Real-time platform &amp; matching engine health.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-zinc-50/60 px-3 py-2.5 text-xs">
                <span className="flex items-center gap-2 font-medium text-zinc-700">
                  <Database className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                  Live Database
                </span>
                <Badge variant={supabaseReady ? "found" : "warning"}>
                  {supabaseReady ? "Connected" : "Standby"}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-zinc-50/60 px-3 py-2.5 text-xs">
                <span className="flex items-center gap-2 font-medium text-zinc-700">
                  <Sparkles className="h-3.5 w-3.5 text-[#6366F1]" aria-hidden="true" />
                  AI Matching Engine
                </span>
                <Badge variant={geminiReady ? "detective" : "warning"}>
                  {geminiReady ? "Active" : "Standby"}
                </Badge>
              </div>
              <p className="pt-1 text-[11px] leading-relaxed text-zinc-500">
                {supabaseReady && geminiReady
                  ? "Automatic matching, multimodal photo analysis, and ownership verification are active."
                  : "Intake forms and deterministic matching remain available."}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quick Workflows</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Link
                href="/report-lost"
                className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2.5 text-xs font-medium text-zinc-700 transition-all duration-200 hover:border-amber-300 hover:bg-[#FFFBEB]/60 hover:text-zinc-900"
              >
                <span className="flex items-center gap-2">
                  <FileSearch className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                  File a Lost Item
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              </Link>
              <Link
                href="/report-found"
                className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2.5 text-xs font-medium text-zinc-700 transition-all duration-200 hover:border-emerald-300 hover:bg-[#ECFDF5]/60 hover:text-zinc-900"
              >
                <span className="flex items-center gap-2">
                  <PackageCheck className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                  Log a Found Item
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              </Link>
              <Link
                href="/detective"
                className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2.5 text-xs font-medium text-zinc-700 transition-all duration-200 hover:border-indigo-300 hover:bg-[#EEF2FF]/60 hover:text-zinc-900"
              >
                <span className="flex items-center gap-2">
                  <SearchCode className="h-3.5 w-3.5 text-[#6366F1]" aria-hidden="true" />
                  Open AI Detective
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              </Link>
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
          onConfirmed={() => void refreshDashboard()}
        />
      ) : null}
    </div>
  );
}
