"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Backpack,
  Calendar,
  CheckCircle2,
  FileText,
  FolderKanban,
  KeyRound,
  Laptop,
  Lock,
  MapPin,
  Package,
  RefreshCw,
  Search,
  SearchCode,
  ShieldCheck,
  Shirt,
  Sparkles,
  Watch,
} from "lucide-react";
import { REPORT_STATUS_LABELS } from "@/lib/constants";
import {
  fetchReportsWithFallback,
  loadSampleReports,
  REPORTS_UPDATED_EVENT,
  resolveReportById,
} from "@/lib/reports-client";
import type { ItemCategory, ItemReport } from "@/types/traceai";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { OwnershipVerificationModal } from "@/components/verification/OwnershipVerificationModal";

type FilterTab = "all" | "lost" | "found" | "matched" | "resolved";

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "lost", label: "Lost" },
  { key: "found", label: "Found" },
  { key: "matched", label: "Potential Matches" },
  { key: "resolved", label: "Resolved" },
];

const CATEGORY_ICONS: Record<ItemCategory, typeof Package> = {
  electronics: Laptop,
  documents: FileText,
  accessories: Watch,
  bags: Backpack,
  keys: KeyRound,
  clothing: Shirt,
  other: Package,
};

function ReportSkeletonCard() {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-1 gap-3.5">
          <div className="h-14 w-14 shrink-0 animate-pulse rounded-lg bg-zinc-200/80" />
          <div className="flex-1 space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="h-5 w-14 animate-pulse rounded bg-zinc-200/80" />
              <div className="h-4 w-48 animate-pulse rounded bg-zinc-200/80" />
            </div>
            <div className="h-3.5 w-full max-w-lg animate-pulse rounded bg-zinc-100" />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div className="h-8 w-24 animate-pulse rounded-md bg-zinc-100" />
        </div>
      </CardContent>
    </Card>
  );
}

export default function MyReportsPage() {
  const [reports, setReports] = useState<ItemReport[]>([]);
  const [dataSource, setDataSource] = useState<"supabase" | "demo">("supabase");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [confirmResolveId, setConfirmResolveId] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);

  const [verifyTarget, setVerifyTarget] = useState<{
    foundReportId: string;
    foundItemTitle: string;
  } | null>(null);

  const loadReports = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError(null);
    const result = await fetchReportsWithFallback();
    setReports(result.reports);
    setDataSource(result.source);
    setError(result.error ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadReports(true);
    }, 0);
    const handler = () => {
      void loadReports(false);
    };
    window.addEventListener(REPORTS_UPDATED_EVENT, handler);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(REPORTS_UPDATED_EVENT, handler);
    };
  }, [loadReports]);

  async function handleConfirmResolved(id: string) {
    setResolvingId(id);
    const res = await resolveReportById(id);
    if (res.success) {
      setReports((prev) =>
        prev.map((r) =>
          r.id === id
            ? { ...r, status: "resolved", updatedAt: new Date().toISOString() }
            : r
        )
      );
      setConfirmResolveId(null);
    } else if (res.error) {
      setError(res.error);
    }
    setResolvingId(null);
  }

  async function handleLoadSamples() {
    setLoadingSample(true);
    try {
      const { reports: seeded, source } = await loadSampleReports();
      setReports(seeded);
      setDataSource(source);
      setError(null);
    } finally {
      setLoadingSample(false);
    }
  }

  const tabCounts = useMemo<Record<FilterTab, number>>(() => {
    return {
      all: reports.length,
      lost: reports.filter((r) => r.reportType === "lost").length,
      found: reports.filter((r) => r.reportType === "found").length,
      matched: reports.filter((r) => r.status === "matched").length,
      resolved: reports.filter((r) => r.status === "resolved").length,
    };
  }, [reports]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((report) => {
      if (activeTab === "lost" && report.reportType !== "lost") return false;
      if (activeTab === "found" && report.reportType !== "found") return false;
      if (activeTab === "matched" && report.status !== "matched") return false;
      if (activeTab === "resolved" && report.status !== "resolved") return false;

      if (!q) return true;
      const haystack = [
        report.title,
        report.description,
        report.brand ?? "",
        report.color ?? "",
        report.location.area,
        report.location.buildingOrLandmark ?? "",
        ...report.distinctiveFeatures,
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [reports, activeTab, searchQuery]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Reports"
        description="Track submitted lost and found reports, verify ownership, and confirm recoveries."
        actions={
          <div className="flex items-center gap-2">
            {dataSource === "demo" ? (
              <Badge variant="warning">Demo Dataset (Local)</Badge>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadReports(true)}
              disabled={loading}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              Refresh
            </Button>
          </div>
        }
      />

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E5E7EB] bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Filter reports by status or type"
        >
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 ${
                  isActive
                    ? "bg-zinc-900 text-white"
                    : "bg-zinc-100/80 text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-white text-zinc-600"
                  }`}
                >
                  {tabCounts[tab.key]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search item, location, mark..."
            aria-label="Search reports"
            className="block w-full rounded-lg border border-[#E5E7EB] bg-zinc-50/50 py-1.5 pr-3 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-zinc-900"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3" aria-label="Loading reports">
          <ReportSkeletonCard />
          <ReportSkeletonCard />
          <ReportSkeletonCard />
        </div>
      ) : error && reports.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
          title="Unable to load reports"
          description={error}
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void loadReports(true)}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </Button>
              <Button
                size="sm"
                onClick={() => void handleLoadSamples()}
                disabled={loadingSample}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {loadingSample ? "Loading..." : "Load Demo Dataset"}
              </Button>
            </div>
          }
        />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
          title="No reports found"
          description="Reports you submit will appear here with automatic match status and ownership verification."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Link
                href="/report-lost"
                className="inline-flex h-8 items-center rounded-md border border-amber-300 bg-[#FFFBEB] px-3 text-xs font-medium text-amber-900 hover:bg-amber-100/80"
              >
                Report a Lost Item
              </Link>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleLoadSamples()}
                disabled={loadingSample}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#6366F1]" aria-hidden="true" />
                {loadingSample ? "Loading..." : "Load Demo Dataset"}
              </Button>
            </div>
          }
        />
      ) : filteredReports.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" aria-hidden="true" />}
          title="No matching reports"
          description="Try clearing your search query or switching to another filter tab."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setActiveTab("all");
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filteredReports.map((report) => {
            const CategoryIcon = CATEGORY_ICONS[report.category] ?? Package;
            const thumbnail = report.imageUrls?.[0];
            const isResolved = report.status === "resolved";
            const isLost = report.reportType === "lost";
            const isConfirmingThis = confirmResolveId === report.id;

            return (
              <Card
                key={report.id}
                className="hover:border-zinc-300 hover:shadow-sm"
              >
                <CardContent className="space-y-3 py-4">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex min-w-0 flex-1 gap-3.5">
                      {thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumbnail}
                          alt={report.title}
                          className="h-14 w-14 shrink-0 rounded-lg border border-[#E5E7EB] object-cover"
                        />
                      ) : (
                        <div
                          className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border ${
                            isLost
                              ? "border-amber-200 bg-[#FFFBEB] text-[#F59E0B]"
                              : "border-emerald-200 bg-[#ECFDF5] text-[#10B981]"
                          }`}
                        >
                          <CategoryIcon className="h-6 w-6" aria-hidden="true" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={isLost ? "lost" : "found"}>
                            {isLost ? "LOST" : "FOUND"}
                          </Badge>
                          <h2 className="truncate text-sm font-semibold text-zinc-900">
                            {report.title}
                          </h2>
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
                        </div>

                        <p className="line-clamp-2 text-xs leading-relaxed text-zinc-600">
                          {report.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-[11px] text-zinc-500">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                            {report.location.area}
                            {report.location.buildingOrLandmark
                              ? ` · ${report.location.buildingOrLandmark}`
                              : ""}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                            {new Date(report.occurredAt).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                          {report.maskedContact ? (
                            <span className="inline-flex items-center gap-1">
                              <Lock className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                              Contact protected ({report.maskedContact})
                            </span>
                          ) : null}
                          {report.hasPrivateClues ? (
                            <span className="inline-flex items-center gap-1 text-indigo-700">
                              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                              Private clues stored
                            </span>
                          ) : null}
                        </div>

                        {report.distinctiveFeatures.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {report.distinctiveFeatures.map((feature) => (
                              <span
                                key={feature}
                                className="inline-flex items-center rounded-full border border-[#E5E7EB] bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700"
                              >
                                {feature}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="flex shrink-0 flex-wrap items-center gap-2 lg:pt-0.5">
                      <Link
                        href={`/detective?query=${encodeURIComponent(
                          `${report.title} - ${report.description}`
                        )}&reportId=${encodeURIComponent(report.id)}`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-indigo-200 bg-[#EEF2FF] px-3 text-xs font-medium text-indigo-700 transition-colors hover:border-indigo-300 hover:bg-indigo-100/80"
                      >
                        <SearchCode className="h-3.5 w-3.5" aria-hidden="true" />
                        Find Matches
                      </Link>

                      {!isLost && !isResolved && dataSource === "supabase" ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            setVerifyTarget({
                              foundReportId: report.id,
                              foundItemTitle: report.title,
                            })
                          }
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                          Verify Claim
                        </Button>
                      ) : null}

                      <Button
                        type="button"
                        variant={isResolved ? "ghost" : "secondary"}
                        size="sm"
                        disabled={isResolved || resolvingId === report.id}
                        onClick={() => setConfirmResolveId(report.id)}
                      >
                        <CheckCircle2
                          className={`h-3.5 w-3.5 ${
                            isResolved ? "text-[#10B981]" : "text-zinc-500"
                          }`}
                          aria-hidden="true"
                        />
                        {isResolved ? "Recovered" : "Mark Recovered"}
                      </Button>
                    </div>
                  </div>

                  {/* Explicit Human Confirmation Bar */}
                  {isConfirmingThis ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-amber-950">
                      <span className="font-medium">
                        Confirm that ownership has been verified in person before marking this case as recovered.
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setConfirmResolveId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={resolvingId === report.id}
                          onClick={() => void handleConfirmResolved(report.id)}
                        >
                          {resolvingId === report.id
                            ? "Confirming..."
                            : "Confirm Human Handover"}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {verifyTarget ? (
        <OwnershipVerificationModal
          open={Boolean(verifyTarget)}
          foundReportId={verifyTarget.foundReportId}
          foundItemTitle={verifyTarget.foundItemTitle}
          onClose={() => setVerifyTarget(null)}
          onConfirmed={() => void loadReports(false)}
        />
      ) : null}
    </div>
  );
}
