import type { Metadata } from "next";
import { ReportForm } from "@/components/reports/ReportForm";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = {
  title: "Report Found Item",
};

export default function ReportFoundPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Report Found Item"
        description="Log a recovered item so TraceAI can cross-match it against active lost reports."
      />
      <ReportForm reportType="found" />
    </div>
  );
}
