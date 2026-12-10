import type { Metadata } from "next";
import { ReportForm } from "@/components/reports/ReportForm";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = {
  title: "Report Lost Item",
};

export default function ReportLostPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Report Lost Item"
        description="Document your missing item with physical details, last seen location, and contact info."
      />
      <ReportForm reportType="lost" />
    </div>
  );
}
