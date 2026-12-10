import Link from "next/link";
import { ArrowRight, FileSearch, FolderKanban, PackageCheck, SearchCode } from "lucide-react";
import { isGeminiConfigured, isSupabaseConfigured } from "@/lib/env";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";

export default function DashboardPage() {
  const supabaseReady = isSupabaseConfigured();
  const geminiReady = isGeminiConfigured();

  const metrics = [
    { label: "Active Lost Reports", value: "0", note: supabaseReady ? "Synced with Supabase" : "Awaiting database setup" },
    { label: "Active Found Reports", value: "0", note: supabaseReady ? "Synced with Supabase" : "Awaiting database setup" },
    { label: "Potential Matches", value: "0", note: "Cross-referenced pairs" },
    { label: "Resolved Cases", value: "0", note: "Verified handovers" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Monitor lost-and-found reports, potential matches, and investigation readiness."
        actions={
          <>
            <Link
              href="/report-lost"
              className="inline-flex h-9 items-center justify-center rounded-md border border-zinc-200 bg-white px-3.5 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-50"
            >
              Report Lost
            </Link>
            <Link
              href="/report-found"
              className="inline-flex h-9 items-center justify-center rounded-md border border-zinc-900 bg-zinc-900 px-3.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
            >
              Report Found
            </Link>
          </>
        }
      />

      {/* Metrics */}
      <section aria-label="Case metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <Card key={metric.label}>
            <CardContent className="py-4">
              <p className="text-xs font-medium text-zinc-500">{metric.label}</p>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-zinc-900">
                {metric.value}
              </p>
              <p className="mt-1 text-[11px] text-zinc-400">{metric.note}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      {/* Integration Status & Quick Actions */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>
              Incoming lost/found filings and AI Detective match candidates.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={<FolderKanban className="h-5 w-5" aria-hidden="true" />}
              title="No reports filed yet"
              description={
                supabaseReady
                  ? "Submit a lost or found item report to start tracking cases and running AI Detective cross-matches."
                  : "Connect Supabase in .env.local to persist reports, or test the intake forms and AI Detective workspace."
              }
              action={
                <Link
                  href="/report-lost"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-900 underline underline-offset-4 hover:text-zinc-600"
                >
                  Create your first report
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              }
            />
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>System Readiness</CardTitle>
              <CardDescription>
                Server-side service configuration status.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-700">Supabase DB &amp; Storage</span>
                <Badge variant={supabaseReady ? "success" : "warning"}>
                  {supabaseReady ? "Configured" : "Not configured"}
                </Badge>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-700">Gemini AI Detective</span>
                <Badge variant={geminiReady ? "success" : "warning"}>
                  {geminiReady ? "Configured" : "Not configured"}
                </Badge>
              </div>
              <p className="border-t border-zinc-100 pt-3 text-[11px] leading-relaxed text-zinc-500">
                API keys are read strictly on the server. See{" "}
                <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[10px]">
                  .env.example
                </code>{" "}
                for required variables.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Workflows</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Link
                href="/report-lost"
                className="flex items-center justify-between rounded-md border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <span className="flex items-center gap-2">
                  <FileSearch className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                  File a Lost Item
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              </Link>
              <Link
                href="/report-found"
                className="flex items-center justify-between rounded-md border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <span className="flex items-center gap-2">
                  <PackageCheck className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                  Log a Found Item
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              </Link>
              <Link
                href="/detective"
                className="flex items-center justify-between rounded-md border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                <span className="flex items-center gap-2">
                  <SearchCode className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                  Open AI Detective
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
