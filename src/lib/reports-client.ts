import type {
  ApiResponse,
  CreateReportPayload,
  EnrichedPotentialMatch,
  ItemReport,
} from "@/types/traceai";

const DEMO_STORAGE_KEY = "traceai_demo_reports_v1";
export const REPORTS_UPDATED_EVENT = "traceai:reports-updated";

/**
 * Clearly labeled demonstration dataset with realistic matching & non-matching campus items.
 */
export const SAMPLE_REPORT_PAYLOADS: CreateReportPayload[] = [
  {
    reportType: "lost",
    title: "Black Samsung Galaxy S24",
    description:
      "Lost near the 2nd floor quiet study tables. Has a clear MagSafe-style case with a small university sticker inside.",
    category: "electronics",
    color: "Black",
    brand: "Samsung",
    distinctiveFeatures: ["clear case", "university sticker", "screen protector"],
    privateAttributes: ["Lock screen shows golden retriever photo", "Last 4 IMEI digits 4821"],
    locationArea: "NIAT Library",
    locationLandmark: "2nd Floor Quiet Zone",
    occurredAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
    reporterContact: "alex.student@niat.edu",
  },
  {
    reportType: "found",
    title: "Black Samsung Phone in Clear Case",
    description:
      "Found on a study desk on the 2nd floor of NIAT Library. Clear magnetic ring case with a sticker tucked inside the back.",
    category: "electronics",
    color: "Black",
    brand: "Samsung",
    distinctiveFeatures: ["clear case", "university sticker", "tempered glass"],
    privateAttributes: ["Golden retriever lock screen wallpaper"],
    locationArea: "NIAT Library",
    locationLandmark: "2nd Floor Study Table 8",
    occurredAt: new Date(Date.now() - 1000 * 60 * 60 * 4).toISOString(),
    handoverLocation: "NIAT Library Front Circulation Desk",
    reporterContact: "library.desk@niat.edu",
  },
  {
    reportType: "found",
    title: "Silver Sony WH-1000XM5 Headphones",
    description:
      "Found in a silver hard-shell zip case left on row G seats after the afternoon seminar.",
    category: "electronics",
    color: "Silver",
    brand: "Sony",
    distinctiveFeatures: ["hard zip case", "scuffed zipper", "USB-C cable inside"],
    privateAttributes: ["Contains braided gray USB-C cable and airplane adapter"],
    locationArea: "Auditorium C",
    locationLandmark: "Row G, Seat 12",
    occurredAt: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
    handoverLocation: "Main Security Desk, Block A",
    reporterContact: "security.blocka@niat.edu",
  },
  {
    reportType: "lost",
    title: "Navy Blue Herschel Backpack",
    description:
      "Contains a 14-inch laptop sleeve, spiral notebook, and stainless steel water bottle in side pocket.",
    category: "bags",
    color: "Blue",
    brand: "Herschel",
    distinctiveFeatures: ["brown leather straps", "striped lining", "enamel pin"],
    privateAttributes: ["Red-and-white striped interior", "Math 204 spiral notebook inside"],
    locationArea: "Cafeteria Block B",
    locationLandmark: "Outdoor Patio Table 4",
    occurredAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    rewardOffered: "Coffee / Gratitude",
  },
];

function buildLocalSampleReports(): ItemReport[] {
  const now = Date.now();
  return [
    {
      id: "demo-lost-1",
      reportType: "lost",
      title: SAMPLE_REPORT_PAYLOADS[0].title,
      description: SAMPLE_REPORT_PAYLOADS[0].description,
      category: SAMPLE_REPORT_PAYLOADS[0].category,
      color: SAMPLE_REPORT_PAYLOADS[0].color,
      brand: SAMPLE_REPORT_PAYLOADS[0].brand,
      distinctiveFeatures: SAMPLE_REPORT_PAYLOADS[0].distinctiveFeatures ?? [],
      location: {
        area: SAMPLE_REPORT_PAYLOADS[0].locationArea,
        buildingOrLandmark: SAMPLE_REPORT_PAYLOADS[0].locationLandmark,
      },
      occurredAt: SAMPLE_REPORT_PAYLOADS[0].occurredAt,
      imageUrls: [],
      maskedContact: "al***@niat.edu",
      hasContact: true,
      hasPrivateClues: true,
      status: "matched",
      createdAt: new Date(now - 1000 * 60 * 60 * 5).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 60 * 4).toISOString(),
    },
    {
      id: "demo-found-1",
      reportType: "found",
      title: SAMPLE_REPORT_PAYLOADS[1].title,
      description: SAMPLE_REPORT_PAYLOADS[1].description,
      category: SAMPLE_REPORT_PAYLOADS[1].category,
      color: SAMPLE_REPORT_PAYLOADS[1].color,
      brand: SAMPLE_REPORT_PAYLOADS[1].brand,
      distinctiveFeatures: SAMPLE_REPORT_PAYLOADS[1].distinctiveFeatures ?? [],
      location: {
        area: SAMPLE_REPORT_PAYLOADS[1].locationArea,
        buildingOrLandmark: SAMPLE_REPORT_PAYLOADS[1].locationLandmark,
      },
      occurredAt: SAMPLE_REPORT_PAYLOADS[1].occurredAt,
      imageUrls: [],
      handoverLocation: SAMPLE_REPORT_PAYLOADS[1].handoverLocation,
      isHeldSafely: true,
      maskedContact: "li***@niat.edu",
      hasContact: true,
      hasPrivateClues: true,
      status: "matched",
      createdAt: new Date(now - 1000 * 60 * 60 * 4).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 60 * 4).toISOString(),
    },
    {
      id: "demo-found-2",
      reportType: "found",
      title: SAMPLE_REPORT_PAYLOADS[2].title,
      description: SAMPLE_REPORT_PAYLOADS[2].description,
      category: SAMPLE_REPORT_PAYLOADS[2].category,
      color: SAMPLE_REPORT_PAYLOADS[2].color,
      brand: SAMPLE_REPORT_PAYLOADS[2].brand,
      distinctiveFeatures: SAMPLE_REPORT_PAYLOADS[2].distinctiveFeatures ?? [],
      location: {
        area: SAMPLE_REPORT_PAYLOADS[2].locationArea,
        buildingOrLandmark: SAMPLE_REPORT_PAYLOADS[2].locationLandmark,
      },
      occurredAt: SAMPLE_REPORT_PAYLOADS[2].occurredAt,
      imageUrls: [],
      handoverLocation: SAMPLE_REPORT_PAYLOADS[2].handoverLocation,
      isHeldSafely: true,
      maskedContact: "se***@niat.edu",
      hasContact: true,
      hasPrivateClues: true,
      status: "open",
      createdAt: new Date(now - 1000 * 60 * 60 * 3).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 60 * 3).toISOString(),
    },
    {
      id: "demo-lost-2",
      reportType: "lost",
      title: SAMPLE_REPORT_PAYLOADS[3].title,
      description: SAMPLE_REPORT_PAYLOADS[3].description,
      category: SAMPLE_REPORT_PAYLOADS[3].category,
      color: SAMPLE_REPORT_PAYLOADS[3].color,
      brand: SAMPLE_REPORT_PAYLOADS[3].brand,
      distinctiveFeatures: SAMPLE_REPORT_PAYLOADS[3].distinctiveFeatures ?? [],
      location: {
        area: SAMPLE_REPORT_PAYLOADS[3].locationArea,
        buildingOrLandmark: SAMPLE_REPORT_PAYLOADS[3].locationLandmark,
      },
      occurredAt: SAMPLE_REPORT_PAYLOADS[3].occurredAt,
      imageUrls: [],
      rewardOffered: SAMPLE_REPORT_PAYLOADS[3].rewardOffered,
      hasPrivateClues: true,
      status: "open",
      createdAt: new Date(now - 1000 * 60 * 60 * 24).toISOString(),
      updatedAt: new Date(now - 1000 * 60 * 60 * 24).toISOString(),
    },
  ];
}

export function readDemoReports(): ItemReport[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ItemReport[]) : [];
  } catch {
    return [];
  }
}

export function writeDemoReports(reports: ItemReport[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(reports));
  } catch {
    // Ignore storage quota errors
  }
}

export function notifyReportsUpdated(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(REPORTS_UPDATED_EVENT));
}

export async function fetchReportsWithFallback(): Promise<{
  reports: ItemReport[];
  source: "supabase" | "demo";
  error?: string;
}> {
  const demoReports = readDemoReports();

  try {
    const res = await fetch("/api/reports");
    const json = (await res.json()) as ApiResponse<ItemReport[]>;

    if (res.ok && json.success) {
      const dbReports = json.data ?? [];
      if (dbReports.length > 0) {
        return { reports: dbReports, source: "supabase" };
      }
      if (demoReports.length > 0) {
        return { reports: demoReports, source: "demo" };
      }
      return { reports: [], source: "supabase" };
    }

    if (demoReports.length > 0) {
      return { reports: demoReports, source: "demo" };
    }

    return {
      reports: [],
      source: "supabase",
      error: json.error?.message ?? "Unable to load reports.",
    };
  } catch {
    if (demoReports.length > 0) {
      return { reports: demoReports, source: "demo" };
    }
    return {
      reports: [],
      source: "supabase",
      error:
        "Unable to connect to the reports service. Please check your connection and try again.",
    };
  }
}

export async function fetchMatches(): Promise<EnrichedPotentialMatch[]> {
  try {
    const res = await fetch("/api/matches");
    const json = (await res.json()) as ApiResponse<EnrichedPotentialMatch[]>;
    if (res.ok && json.success && Array.isArray(json.data)) {
      return json.data;
    }
    return [];
  } catch {
    return [];
  }
}

export async function loadSampleReports(): Promise<{
  reports: ItemReport[];
  source: "supabase" | "demo";
}> {
  try {
    let anyDbSuccess = false;
    for (const payload of SAMPLE_REPORT_PAYLOADS) {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok || res.status === 409) {
        anyDbSuccess = true;
      } else if (res.status >= 500) {
        anyDbSuccess = false;
        break;
      }
    }

    if (anyDbSuccess) {
      const refreshed = await fetchReportsWithFallback();
      notifyReportsUpdated();
      return { reports: refreshed.reports, source: "supabase" };
    }
  } catch {
    // Fall back to local demo data below
  }

  const localSamples = buildLocalSampleReports();
  writeDemoReports(localSamples);
  notifyReportsUpdated();
  return { reports: localSamples, source: "demo" };
}

export async function resolveReportById(
  id: string
): Promise<{ success: boolean; error?: string }> {
  const demoReports = readDemoReports();
  const isDemo = demoReports.some((r) => r.id === id);

  if (isDemo) {
    const updated = demoReports.map((r) =>
      r.id === id
        ? { ...r, status: "resolved" as const, updatedAt: new Date().toISOString() }
        : r
    );
    writeDemoReports(updated);
    notifyReportsUpdated();
    return { success: true };
  }

  try {
    const res = await fetch("/api/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "resolved", humanConfirmed: true }),
    });
    const json = (await res.json()) as ApiResponse<ItemReport>;
    if (!res.ok || !json.success) {
      return {
        success: false,
        error: json.error?.message ?? "Unable to mark report as resolved.",
      };
    }
    notifyReportsUpdated();
    return { success: true };
  } catch {
    return {
      success: false,
      error: "Network error while updating report status.",
    };
  }
}
