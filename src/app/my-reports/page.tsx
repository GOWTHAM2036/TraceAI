"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FolderKanban, RefreshCw } from "lucide-react";
import { REPORT_STATUS_LABELS } from "@/lib/constants";
import type { ApiResponse, ItemReport } from "@/types/traceai";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function MyReportsPage() {
  const [reports, setReports] = useState<ItemReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadReports(showSpinner = true) {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/reports");
      const json = (await res.json()) as ApiResponse<ItemReport[]>;
      if (!res.ok || !json.success) {
        setError(json.error?.message ?? "Unable to load reports.");
        setReports([]);
      } else {
        setReports(json.data ?? []);
      }
    } catch {
      setError("Network error while loading reports.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/reports")
      .then((res) => res.json().then((json: ApiResponse<ItemReport[]>) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok || !json.success) {
          setError(json.error?.message ?? "Unable to load reports.");
          setReports([]);
        } else {
          setReports(json.data ?? []);
        }
      })
      .catch(() => {
        if (!active) return;
        setError("Network error while loading reports.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Reports"
        description="Track your submitted lost and found reports and review match status."
        actions={
          <Button variant="secondary" size="sm" onClick={() => void loadReports(true)}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {loading ? (
        <Card>
          <CardContent className="py-10 text-center text-xs text-zinc-500">
            Loading reports...
          </CardContent>
        </Card>
      ) : error ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
          title="Database connection required"
          description={error}
          action={
            <Link
              href="/report-lost"
              className="text-xs font-medium text-zinc-900 underline underline-offset-4"
            >
              Go to Report Lost
            </Link>
          }
        />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
          title="No reports found"
          description="Reports you submit will appear here with real-time status updates."
          action={
            <Link
              href="/report-lost"
              className="text-xs font-medium text-zinc-900 underline underline-offset-4"
            >
              Submit a report
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <Card key={report.id}>
              <CardContent className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant={report.reportType === "lost" ? "warning" : "info"}>
                      {report.reportType === "lost" ? "Lost" : "Found"}
                    </Badge>
                    <h2 className="text-sm font-medium text-zinc-900">
                      {report.title}
                    </h2>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    {report.description}
                  </p>
                </div>
                <Badge variant="neutral">
                  {REPORT_STATUS_LABELS[report.status] ?? report.status}
                </Badge>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
