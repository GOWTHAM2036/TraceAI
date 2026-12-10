import type { ItemCategory, ReportStatus } from "@/types/traceai";

export interface NavItem {
  label: string;
  href: string;
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    description: "Overview of active cases and system readiness",
  },
  {
    label: "Report Lost",
    href: "/report-lost",
    description: "File a missing item report with key identifiers",
  },
  {
    label: "Report Found",
    href: "/report-found",
    description: "Log a recovered item for owner matching",
  },
  {
    label: "AI Detective",
    href: "/detective",
    description: "Run Gemini-assisted cross-matching & analysis",
  },
  {
    label: "My Reports",
    href: "/my-reports",
    description: "Track submitted reports and match status",
  },
];

export const ITEM_CATEGORIES: { value: ItemCategory; label: string }[] = [
  { value: "electronics", label: "Electronics" },
  { value: "documents", label: "ID & Documents" },
  { value: "accessories", label: "Accessories & Watches" },
  { value: "bags", label: "Bags & Backpacks" },
  { value: "keys", label: "Keys & Access Cards" },
  { value: "clothing", label: "Clothing & Eyewear" },
  { value: "other", label: "Other" },
];

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  open: "Open",
  investigating: "Investigating",
  matched: "Potential Match",
  resolved: "Resolved",
  archived: "Archived",
};
