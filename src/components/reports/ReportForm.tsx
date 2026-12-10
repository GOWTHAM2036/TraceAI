"use client";

import Link from "next/link";
import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  ImagePlus,
  Lock,
  RefreshCw,
  SearchCode,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { ITEM_CATEGORIES } from "@/lib/constants";
import { notifyReportsUpdated } from "@/lib/reports-client";
import type {
  ApiResponse,
  CreateReportPayload,
  CreateReportResponse,
  ItemCategory,
  ReportType,
  VisualAnalysisResult,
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
import { Input, Select, Textarea } from "@/components/ui/FormField";

interface ReportFormProps {
  reportType: ReportType;
}

interface AutoFillFields {
  title: string;
  category: ItemCategory;
  description: string;
  color: string;
  brand: string;
  distinctiveFeatures: string[];
  locationArea: string;
  locationLandmark: string;
}

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const COLOR_SWATCHES: { name: string; hex: string; ring: string }[] = [
  { name: "Black", hex: "#18181B", ring: "ring-zinc-900" },
  { name: "White", hex: "#FFFFFF", ring: "ring-zinc-400" },
  { name: "Silver", hex: "#CBD5E1", ring: "ring-slate-400" },
  { name: "Blue", hex: "#2563EB", ring: "ring-blue-600" },
  { name: "Red", hex: "#DC2626", ring: "ring-red-600" },
  { name: "Gold", hex: "#D97706", ring: "ring-amber-600" },
  { name: "Brown", hex: "#78350F", ring: "ring-amber-900" },
  { name: "Green", hex: "#059669", ring: "ring-emerald-600" },
];

function formatFriendlyError(err: unknown): string {
  if (err instanceof Error) {
    const lower = err.message.toLowerCase();
    if (
      lower.includes("fetch failed") ||
      lower.includes("failed to fetch") ||
      lower.includes("networkerror") ||
      lower.includes("network request failed") ||
      lower.includes("unexpected token") ||
      lower.includes("json")
    ) {
      return "Unable to reach the server right now. Please check your connection and try again.";
    }
    return err.message;
  }
  return "An unexpected network error occurred while submitting your report.";
}

async function safeJsonResponse<T>(res: Response): Promise<ApiResponse<T> | null> {
  try {
    return (await res.json()) as ApiResponse<T>;
  } catch {
    return null;
  }
}

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read the selected image."));
    reader.onload = () => {
      const rawUrl = String(reader.result ?? "");
      const img = new Image();
      img.onerror = () => resolve(rawUrl);
      img.onload = () => {
        const maxDim = 800;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputMime =
          file.type === "image/png" ? "image/png" : "image/jpeg";
        resolve(canvas.toDataURL(outputMime, 0.82));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function ReportForm({ reportType }: ReportFormProps) {
  const isLost = reportType === "lost";

  // AI Quick-Fill state
  const [quickFillOpen, setQuickFillOpen] = useState(true);
  const [quickFillSentence, setQuickFillSentence] = useState("");
  const [autoFilling, setAutoFilling] = useState(false);
  const [quickFillNotice, setQuickFillNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Form fields
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ItemCategory>("electronics");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("");
  const [brand, setBrand] = useState("");
  const [featureTags, setFeatureTags] = useState<string[]>([]);
  const [featureInput, setFeatureInput] = useState("");
  const [privateTags, setPrivateTags] = useState<string[]>([]);
  const [privateInput, setPrivateInput] = useState("");
  const [locationArea, setLocationArea] = useState("");
  const [locationLandmark, setLocationLandmark] = useState("");
  const [occurredAt, setOccurredAt] = useState("");
  const [reporterContact, setReporterContact] = useState("");
  const [extraField, setExtraField] = useState("");

  // Photo upload & Multimodal Gemini analysis state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<{
    url: string;
    name: string;
    sizeLabel: string;
  } | null>(null);
  const [analyzingImage, setAnalyzingImage] = useState(false);
  const [visualAnalysis, setVisualAnalysis] =
    useState<VisualAnalysisResult | null>(null);
  const [visualDraftFeatures, setVisualDraftFeatures] = useState<string[]>([]);
  const [visualFeatureInput, setVisualFeatureInput] = useState("");
  const [visualApplied, setVisualApplied] = useState(false);
  const [visualError, setVisualError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [duplicateConflict, setDuplicateConflict] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
    matching?: CreateReportResponse["matching"];
    reportId?: string;
    reportTitle?: string;
  } | null>(null);

  function addTag(
    raw: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) {
    const cleaned = raw.trim().replace(/,+$/, "").trim();
    if (!cleaned) return;
    setter((prev) =>
      prev.some((t) => t.toLowerCase() === cleaned.toLowerCase())
        ? prev
        : [...prev, cleaned]
    );
  }

  function removeTag(
    tag: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) {
    setter((prev) => prev.filter((t) => t !== tag));
  }

  function handleTagKeyDown(
    e: KeyboardEvent<HTMLInputElement>,
    inputVal: string,
    setInput: (v: string) => void,
    tags: string[],
    setTags: React.Dispatch<React.SetStateAction<string[]>>
  ) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (inputVal.trim()) {
        addTag(inputVal, setTags);
        setInput("");
      }
    } else if (e.key === "Backspace" && !inputVal && tags.length > 0) {
      setTags((prev) => prev.slice(0, -1));
    }
  }

  async function runVisualAnalysis(imageDataUrl: string) {
    setAnalyzingImage(true);
    setVisualError(null);
    setVisualApplied(false);

    try {
      const res = await fetch("/api/reports/analyze-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl, reportType }),
      });
      const json = await safeJsonResponse<VisualAnalysisResult>(res);

      if (!res.ok || !json?.success || !json.data) {
        setVisualError(
          json?.error?.message ?? "Unable to analyze photo with Gemini."
        );
      } else {
        setVisualAnalysis(json.data);
        setVisualDraftFeatures(json.data.visibleFeatures ?? []);
      }
    } catch (err) {
      setVisualError(formatFriendlyError(err));
    } finally {
      setAnalyzingImage(false);
    }
  }

  function applyVisualEvidenceToForm() {
    if (!visualAnalysis) return;
    if (visualAnalysis.title.trim()) {
      setTitle(visualAnalysis.title.trim());
    }
    if (visualAnalysis.category) {
      setCategory(visualAnalysis.category);
    }
    if (visualAnalysis.color.trim()) {
      setColor(visualAnalysis.color.trim());
    }
    if (visualAnalysis.brand.trim()) {
      setBrand(visualAnalysis.brand.trim());
    }
    if (visualDraftFeatures.length > 0) {
      setFeatureTags((prev) => {
        const merged = [...prev];
        for (const f of visualDraftFeatures) {
          if (!merged.some((m) => m.toLowerCase() === f.toLowerCase())) {
            merged.push(f);
          }
        }
        return merged;
      });
    }
    if (!description.trim() && visualAnalysis.summary) {
      setDescription(visualAnalysis.summary);
    }
    setVisualApplied(true);
  }

  async function handleFileSelection(file: File | null | undefined) {
    if (!file) return;
    setFeedback(null);
    setVisualError(null);

    if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
      setFeedback({
        type: "error",
        message: "Unsupported image format. Please upload a JPEG, PNG, or WebP file.",
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setFeedback({
        type: "error",
        message: "Image file is larger than 5 MB. Please choose a smaller photo.",
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    try {
      const compressedUrl = await compressImageToDataUrl(file);
      const sizeKb = Math.max(1, Math.round(file.size / 1024));
      setPhotoPreview({
        url: compressedUrl,
        name: file.name,
        sizeLabel:
          sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`,
      });
      void runVisualAnalysis(compressedUrl);
    } catch (err) {
      setFeedback({
        type: "error",
        message: formatFriendlyError(err),
      });
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    void handleFileSelection(file);
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    void handleFileSelection(e.target.files?.[0]);
  }

  async function handleAutoFill() {
    if (!quickFillSentence.trim()) return;
    setAutoFilling(true);
    setQuickFillNotice(null);

    try {
      const res = await fetch("/api/reports/autofill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sentence: quickFillSentence.trim(),
          reportType,
        }),
      });
      const json = await safeJsonResponse<AutoFillFields>(res);
      if (res.ok && json?.success && json.data) {
        const d = json.data;
        if (d.title) setTitle(d.title);
        if (d.category) setCategory(d.category);
        if (d.description) setDescription(d.description);
        if (d.color) setColor(d.color);
        if (d.brand) setBrand(d.brand);
        if (Array.isArray(d.distinctiveFeatures) && d.distinctiveFeatures.length > 0) {
          setFeatureTags(d.distinctiveFeatures);
        }
        if (d.locationArea) setLocationArea(d.locationArea);
        if (d.locationLandmark) setLocationLandmark(d.locationLandmark);
        setQuickFillNotice({
          type: "success",
          text: "Fields populated! Review and adjust any details below.",
        });
      } else {
        setQuickFillNotice({
          type: "error",
          text:
            json?.error?.message ?? "Could not auto-fill from that description.",
        });
      }
    } catch (err) {
      setQuickFillNotice({
        type: "error",
        text: formatFriendlyError(err),
      });
    } finally {
      setAutoFilling(false);
    }
  }

  async function submitReport(allowDuplicate = false) {
    setSubmitting(true);
    setFeedback(null);
    setDuplicateConflict(null);

    const finalFeatures = featureInput.trim()
      ? Array.from(new Set([...featureTags, featureInput.trim()]))
      : featureTags;

    const finalPrivate = privateInput.trim()
      ? Array.from(new Set([...privateTags, privateInput.trim()]))
      : privateTags;

    const payload: CreateReportPayload = {
      reportType,
      title,
      description,
      category,
      color: color || undefined,
      brand: brand || undefined,
      distinctiveFeatures: finalFeatures,
      privateAttributes: finalPrivate,
      visualAnalysis: visualAnalysis
        ? { ...visualAnalysis, visibleFeatures: visualDraftFeatures }
        : undefined,
      locationArea,
      locationLandmark: locationLandmark || undefined,
      occurredAt: occurredAt || new Date().toISOString(),
      imageUrls: photoPreview?.url ? [photoPreview.url] : undefined,
      reporterContact: reporterContact || undefined,
      allowDuplicate,
      ...(isLost
        ? { rewardOffered: extraField || undefined }
        : { handoverLocation: extraField || undefined }),
    };

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await safeJsonResponse<CreateReportResponse>(res);

      if (res.status === 409 && json?.error?.code === "DUPLICATE_REPORT") {
        setDuplicateConflict(json.error.message);
        return;
      }

      if (!res.ok || !json?.success || !json.data) {
        setFeedback({
          type: "error",
          message:
            json?.error?.message ??
            "Unable to submit report right now. Please try again.",
        });
      } else {
        notifyReportsUpdated();
        const { report, matching } = json.data;
        setFeedback({
          type: "success",
          message: `${isLost ? "Lost" : "Found"} item report submitted successfully.`,
          matching,
          reportId: report.id,
          reportTitle: report.title,
        });
        setTitle("");
        setDescription("");
        setColor("");
        setBrand("");
        setFeatureTags([]);
        setFeatureInput("");
        setPrivateTags([]);
        setPrivateInput("");
        setLocationArea("");
        setLocationLandmark("");
        setOccurredAt("");
        setReporterContact("");
        setExtraField("");
        setPhotoPreview(null);
        setVisualAnalysis(null);
        setVisualDraftFeatures([]);
        setVisualApplied(false);
        setQuickFillSentence("");
        setQuickFillNotice(null);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message: formatFriendlyError(err),
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await submitReport(false);
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>
              {isLost ? "Lost Item Details" : "Found Item Details"}
            </CardTitle>
            <Badge variant={isLost ? "lost" : "found"}>
              {isLost ? "LOST REPORT" : "FOUND REPORT"}
            </Badge>
          </div>
          <CardDescription>
            Provide specific physical attributes, optional photo evidence, and location context. Automatic matching runs on submission.
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* AI Quick-Fill Collapsible Banner */}
        <div className="rounded-xl border border-indigo-200/80 bg-[#EEF2FF]/70 p-3.5 transition-all duration-200">
          <button
            type="button"
            onClick={() => setQuickFillOpen((prev) => !prev)}
            aria-expanded={quickFillOpen}
            className="flex w-full items-center justify-between gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <span className="flex items-center gap-2 text-xs font-semibold text-indigo-900">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#6366F1] text-white">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              Describe your item in one sentence to auto-fill fields with Gemini AI
            </span>
            {quickFillOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
            )}
          </button>

          {quickFillOpen ? (
            <div className="mt-3 space-y-2">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={quickFillSentence}
                  onChange={(e) => setQuickFillSentence(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleAutoFill();
                    }
                  }}
                  placeholder={
                    isLost
                      ? "e.g., Lost my black Samsung Galaxy S24 with a clear case near NIAT Library"
                      : "e.g., Found silver Sony headphones in a zip case near Auditorium C"
                  }
                  aria-label="One-sentence item description for AI auto-fill"
                  className="block w-full rounded-md border border-indigo-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#6366F1] focus:outline-none focus:ring-1 focus:ring-[#6366F1]"
                />
                <Button
                  type="button"
                  onClick={() => void handleAutoFill()}
                  disabled={autoFilling || !quickFillSentence.trim()}
                  className="shrink-0 border-[#6366F1] bg-[#6366F1] text-white hover:bg-indigo-600 disabled:border-indigo-300 disabled:bg-indigo-300"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {autoFilling ? "Extracting..." : "Auto-Fill"}
                </Button>
              </div>
              {quickFillNotice ? (
                <p
                  className={`text-[11px] font-medium ${
                    quickFillNotice.type === "error"
                      ? "text-amber-800"
                      : "text-indigo-800"
                  }`}
                >
                  {quickFillNotice.text}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Drag-and-Drop Image Upload + Gemini Multimodal Visual Analysis */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="block text-xs font-medium text-zinc-700">
                Item Photo &amp; Gemini Visual Analysis (Optional)
              </span>
              <span className="text-[11px] text-zinc-500">
                JPEG, PNG, or WebP &middot; Max 5 MB
              </span>
            </div>

            {photoPreview ? (
              <div className="space-y-3 rounded-xl border border-[#E5E7EB] bg-zinc-50/70 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoPreview.url}
                      alt="Uploaded item preview"
                      className="h-16 w-16 shrink-0 rounded-lg border border-[#E5E7EB] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-zinc-900">
                        {photoPreview.name}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {photoPreview.sizeLabel} &middot;{" "}
                        {analyzingImage
                          ? "Analyzing visible characteristics..."
                          : visualAnalysis
                            ? `Visual evidence extracted (${visualAnalysis.modelUsed})`
                            : "Ready for submission"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={analyzingImage}
                      onClick={() => void runVisualAnalysis(photoPreview.url)}
                    >
                      <Eye className="h-3.5 w-3.5 text-[#6366F1]" aria-hidden="true" />
                      {analyzingImage ? "Analyzing..." : "Re-analyze"}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setPhotoPreview(null);
                        setVisualAnalysis(null);
                        setVisualDraftFeatures([]);
                        setVisualFeatureInput("");
                        setVisualApplied(false);
                        setVisualError(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                      Remove
                    </Button>
                  </div>
                </div>

                {visualError ? (
                  <p className="text-xs font-medium text-amber-800">{visualError}</p>
                ) : null}

                {visualAnalysis ? (
                  <div className="space-y-2.5 rounded-lg border border-indigo-200/80 bg-white p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-semibold text-indigo-900">
                        <Sparkles className="h-3.5 w-3.5 text-[#6366F1]" aria-hidden="true" />
                        Extracted Visual Evidence (Review &amp; Edit)
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant={visualApplied ? "secondary" : "primary"}
                        onClick={applyVisualEvidenceToForm}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        {visualApplied ? "Applied to Form" : "Apply to Form Fields"}
                      </Button>
                    </div>

                    {visualAnalysis.privacyWarnings.length > 0 ? (
                      <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-[#FFFBEB] p-2.5 text-amber-900">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <div>
                          <p className="font-semibold">Privacy Warning</p>
                          <ul className="mt-0.5 list-disc pl-4">
                            {visualAnalysis.privacyWarnings.map((w, i) => (
                              <li key={i}>{w}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    ) : null}

                    <div className="grid gap-2 text-[11px] text-zinc-700 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="block">
                        <span className="font-semibold text-zinc-700">Suggested Title</span>
                        <input
                          type="text"
                          value={visualAnalysis.title}
                          onChange={(e) =>
                            setVisualAnalysis((prev) =>
                              prev ? { ...prev, title: e.target.value } : prev
                            )
                          }
                          className="mt-1 block w-full rounded border border-[#E5E7EB] bg-zinc-50/50 px-2 py-1 text-xs text-zinc-900 focus:border-[#6366F1] focus:bg-white focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="font-semibold text-zinc-700">Category</span>
                        <select
                          value={visualAnalysis.category}
                          onChange={(e) =>
                            setVisualAnalysis((prev) =>
                              prev
                                ? { ...prev, category: e.target.value as ItemCategory }
                                : prev
                            )
                          }
                          className="mt-1 block w-full rounded border border-[#E5E7EB] bg-zinc-50/50 px-2 py-1 text-xs text-zinc-900 focus:border-[#6366F1] focus:bg-white focus:outline-none"
                        >
                          {ITEM_CATEGORIES.map((cat) => (
                            <option key={cat.value} value={cat.value}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="font-semibold text-zinc-700">Visible Color</span>
                        <input
                          type="text"
                          value={visualAnalysis.color}
                          placeholder="Not clear"
                          onChange={(e) =>
                            setVisualAnalysis((prev) =>
                              prev ? { ...prev, color: e.target.value } : prev
                            )
                          }
                          className="mt-1 block w-full rounded border border-[#E5E7EB] bg-zinc-50/50 px-2 py-1 text-xs text-zinc-900 focus:border-[#6366F1] focus:bg-white focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="font-semibold text-zinc-700">Visible Brand</span>
                        <input
                          type="text"
                          value={visualAnalysis.brand}
                          placeholder="Not legible"
                          onChange={(e) =>
                            setVisualAnalysis((prev) =>
                              prev ? { ...prev, brand: e.target.value } : prev
                            )
                          }
                          className="mt-1 block w-full rounded border border-[#E5E7EB] bg-zinc-50/50 px-2 py-1 text-xs text-zinc-900 focus:border-[#6366F1] focus:bg-white focus:outline-none"
                        />
                      </label>
                    </div>

                    <div>
                      <p className="mb-1 text-[11px] font-medium text-zinc-600">
                        Visible Characteristics (review, remove inaccurate tags, or add missed details):
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {visualDraftFeatures.map((feat) => (
                          <span
                            key={feat}
                            className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-[#EEF2FF] px-2.5 py-0.5 text-[11px] font-medium text-indigo-800"
                          >
                            {feat}
                            <button
                              type="button"
                              onClick={() =>
                                setVisualDraftFeatures((prev) =>
                                  prev.filter((x) => x !== feat)
                                )
                              }
                              aria-label={`Remove visual feature ${feat}`}
                              className="rounded-full p-0.5 hover:bg-indigo-200/70"
                            >
                              <X className="h-2.5 w-2.5" aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                        <input
                          type="text"
                          value={visualFeatureInput}
                          onChange={(e) => setVisualFeatureInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === ",") {
                              e.preventDefault();
                              const cleaned = visualFeatureInput.trim().replace(/,+$/, "");
                              if (
                                cleaned &&
                                !visualDraftFeatures.some(
                                  (x) => x.toLowerCase() === cleaned.toLowerCase()
                                )
                              ) {
                                setVisualDraftFeatures((prev) => [...prev, cleaned]);
                              }
                              setVisualFeatureInput("");
                            }
                          }}
                          placeholder="+ Add visible feature"
                          aria-label="Add visible feature"
                          className="min-w-32 rounded border border-[#E5E7EB] bg-zinc-50/50 px-2 py-0.5 text-[11px] text-zinc-900 placeholder:text-zinc-400 focus:border-[#6366F1] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <p className="text-[11px] text-zinc-500">
                      {visualAnalysis.confidenceNote}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 ${
                  dragActive
                    ? "border-[#6366F1] bg-[#EEF2FF]/60"
                    : "border-[#E5E7EB] bg-zinc-50/50 hover:border-zinc-300 hover:bg-zinc-50"
                }`}
              >
                <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-zinc-500">
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                </div>
                <p className="text-xs font-medium text-zinc-800">
                  Drag &amp; drop an item photo here, or{" "}
                  <span className="underline underline-offset-2">browse</span>
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  Gemini extracts only visible characteristics for you to review
                </p>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileInputChange}
              className="hidden"
              aria-label="Upload item photo"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="item-title"
              label="Item Title"
              required
              placeholder={
                isLost
                  ? "e.g., Space Gray MacBook Pro 14-inch"
                  : "e.g., Black Leather Wallet with Campus ID"
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <Select
              id="item-category"
              label="Category"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value as ItemCategory)}
            >
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </Select>
          </div>

          <Textarea
            id="item-description"
            label="Detailed Description"
            required
            placeholder="Describe condition, contents, stickers, scratches, or anything that uniquely identifies this item."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="item-brand"
              label="Brand / Make"
              placeholder="e.g., Apple, Fossil, Sony"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            />

            <div>
              <Input
                id="item-color"
                label="Primary Color"
                placeholder="e.g., Matte Black"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
              <div
                className="mt-2 flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Quick-select primary color"
              >
                {COLOR_SWATCHES.map((swatch) => {
                  const isSelected =
                    color.trim().toLowerCase() === swatch.name.toLowerCase();
                  return (
                    <button
                      key={swatch.name}
                      type="button"
                      onClick={() => setColor(swatch.name)}
                      title={swatch.name}
                      aria-label={`Select color ${swatch.name}`}
                      aria-pressed={isSelected}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-zinc-900 ${
                        isSelected
                          ? `border-zinc-900 bg-zinc-900 text-white ring-1 ${swatch.ring}`
                          : "border-[#E5E7EB] bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50"
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full border border-black/15"
                        style={{ backgroundColor: swatch.hex }}
                        aria-hidden="true"
                      />
                      {swatch.name}
                      {isSelected ? (
                        <Check className="h-2.5 w-2.5" aria-hidden="true" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Public Distinctive Marks Tag/Chip Input */}
          <div>
            <label
              htmlFor="item-features"
              className="block text-xs font-medium text-zinc-700"
            >
              Distinctive Marks (Publicly Visible for Matching)
            </label>
            <div className="mt-1.5 flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 focus-within:border-zinc-900 focus-within:ring-1 focus-within:ring-zinc-900">
              {featureTags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full border border-[#E5E7EB] bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-800"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag, setFeatureTags)}
                    aria-label={`Remove ${tag}`}
                    className="rounded-full p-0.5 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-900"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
              <input
                id="item-features"
                type="text"
                value={featureInput}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.includes(",")) {
                    const parts = val.split(",");
                    parts.slice(0, -1).forEach((p) => addTag(p, setFeatureTags));
                    setFeatureInput(parts[parts.length - 1] ?? "");
                  } else {
                    setFeatureInput(val);
                  }
                }}
                onKeyDown={(e) =>
                  handleTagKeyDown(
                    e,
                    featureInput,
                    setFeatureInput,
                    featureTags,
                    setFeatureTags
                  )
                }
                onBlur={() => {
                  if (featureInput.trim()) {
                    addTag(featureInput, setFeatureTags);
                    setFeatureInput("");
                  }
                }}
                placeholder={
                  featureTags.length === 0
                    ? "Type a mark & press Enter or comma (e.g., cracked corner, blue lanyard)"
                    : "Add another mark..."
                }
                className="min-w-44 flex-1 bg-transparent py-0.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Private Verification Clues (Hidden from Claimants) */}
          <div>
            <label
              htmlFor="private-clues"
              className="flex items-center gap-1.5 text-xs font-medium text-zinc-700"
            >
              <Lock className="h-3.5 w-3.5 text-[#6366F1]" aria-hidden="true" />
              Private Verification Clues (Hidden from Public — Used to Verify Ownership)
            </label>
            <div className="mt-1.5 flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border border-indigo-200/80 bg-[#EEF2FF]/30 px-2.5 py-1.5 focus-within:border-[#6366F1] focus-within:ring-1 focus-within:ring-[#6366F1]">
              {privateTags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-xs font-medium text-indigo-900"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag, setPrivateTags)}
                    aria-label={`Remove private clue ${tag}`}
                    className="rounded-full p-0.5 text-indigo-500 hover:bg-indigo-100 hover:text-indigo-900"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
              <input
                id="private-clues"
                type="text"
                value={privateInput}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.includes(",")) {
                    const parts = val.split(",");
                    parts.slice(0, -1).forEach((p) => addTag(p, setPrivateTags));
                    setPrivateInput(parts[parts.length - 1] ?? "");
                  } else {
                    setPrivateInput(val);
                  }
                }}
                onKeyDown={(e) =>
                  handleTagKeyDown(
                    e,
                    privateInput,
                    setPrivateInput,
                    privateTags,
                    setPrivateTags
                  )
                }
                onBlur={() => {
                  if (privateInput.trim()) {
                    addTag(privateInput, setPrivateTags);
                    setPrivateInput("");
                  }
                }}
                placeholder={
                  privateTags.length === 0
                    ? "e.g., Lock screen wallpaper, inner pocket contents, last 4 serial digits"
                    : "Add another private clue..."
                }
                className="min-w-44 flex-1 bg-transparent py-0.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
              />
            </div>
            <p className="mt-1 text-[11px] text-zinc-500">
              Never shown publicly. Only used server-side to generate and grade ownership verification questions.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              id="location-area"
              label={isLost ? "Last Seen Area" : "Found Area"}
              required
              placeholder="e.g., Central Library, Block B"
              value={locationArea}
              onChange={(e) => setLocationArea(e.target.value)}
            />
            <Input
              id="location-landmark"
              label="Specific Landmark / Room"
              placeholder="e.g., 2nd Floor Study Desk 14"
              value={locationLandmark}
              onChange={(e) => setLocationLandmark(e.target.value)}
            />
            <Input
              id="occurred-at"
              label={isLost ? "Approximate Date & Time" : "Found Date & Time"}
              type="datetime-local"
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="reporter-contact"
              label="Contact Email or Phone (Protected)"
              placeholder="e.g., name@example.edu"
              value={reporterContact}
              onChange={(e) => setReporterContact(e.target.value)}
            />
            <Input
              id="extra-field"
              label={isLost ? "Reward Offered (Optional)" : "Current Custody / Desk"}
              placeholder={
                isLost
                  ? "e.g., None / $20"
                  : "e.g., Campus Security Desk, Gate 1"
              }
              value={extraField}
              onChange={(e) => setExtraField(e.target.value)}
            />
          </div>

          {duplicateConflict ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-[#FFFBEB] px-3.5 py-3 text-xs text-amber-900"
            >
              <span className="flex items-center gap-2 font-medium">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {duplicateConflict}
              </span>
              <div className="flex items-center gap-2">
                <Link
                  href="/my-reports"
                  className="rounded-md border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-50"
                >
                  View Existing
                </Link>
                <Button
                  type="button"
                  size="sm"
                  disabled={submitting}
                  onClick={() => void submitReport(true)}
                >
                  Submit Anyway
                </Button>
              </div>
            </div>
          ) : null}

          {feedback ? (
            <div
              role={feedback.type === "error" ? "alert" : "status"}
              className={`space-y-2 rounded-lg border px-3.5 py-3 text-xs ${
                feedback.type === "success"
                  ? "border-emerald-200 bg-[#ECFDF5] text-emerald-950"
                  : "border-amber-300 bg-[#FFFBEB] text-amber-900"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {feedback.message}
                </span>
                {feedback.type === "error" ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => void submitReport(false)}
                    disabled={submitting}
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    Retry
                  </Button>
                ) : null}
              </div>

              {feedback.type === "success" && feedback.matching ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200/80 pt-2">
                  <p className="text-emerald-900">
                    {feedback.matching.matchesCreated > 0
                      ? `Automatic matching shortlisted ${feedback.matching.shortlistedCount} opposite-type report(s) and persisted ${feedback.matching.matchesCreated} potential match pair(s) (top similarity: ${feedback.matching.topMatchScore}% — unverified).`
                      : feedback.matching.note ||
                        `Checked ${feedback.matching.shortlistedCount} shortlisted opposite-type report(s); no high-similarity match pairs yet.`}
                  </p>
                  {feedback.reportId ? (
                    <Link
                      href={`/detective?query=${encodeURIComponent(
                        feedback.reportTitle ?? ""
                      )}&reportId=${encodeURIComponent(feedback.reportId)}`}
                      className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-[#EEF2FF] px-2.5 py-1 font-medium text-indigo-800 hover:bg-indigo-100"
                    >
                      <SearchCode className="h-3.5 w-3.5" aria-hidden="true" />
                      Open in AI Detective
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-3 border-t border-zinc-100 pt-4">
            <Button type="submit" disabled={submitting}>
              {submitting
                ? "Submitting & Matching..."
                : isLost
                  ? "Submit Lost Report"
                  : "Submit Found Report"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
