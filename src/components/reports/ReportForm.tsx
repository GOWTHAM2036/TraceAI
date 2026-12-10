"use client";

import { useState, type FormEvent } from "react";
import { ITEM_CATEGORIES } from "@/lib/constants";
import type { ApiResponse, CreateReportPayload, ItemCategory, ReportType } from "@/types/traceai";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/FormField";

interface ReportFormProps {
  reportType: ReportType;
}

export function ReportForm({ reportType }: ReportFormProps) {
  const isLost = reportType === "lost";

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ItemCategory>("electronics");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("");
  const [brand, setBrand] = useState("");
  const [featuresRaw, setFeaturesRaw] = useState("");
  const [locationArea, setLocationArea] = useState("");
  const [locationLandmark, setLocationLandmark] = useState("");
  const [occurredAt, setOccurredAt] = useState("");
  const [reporterContact, setReporterContact] = useState("");
  const [extraField, setExtraField] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const payload: CreateReportPayload = {
      reportType,
      title,
      description,
      category,
      color: color || undefined,
      brand: brand || undefined,
      distinctiveFeatures: featuresRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      locationArea,
      locationLandmark: locationLandmark || undefined,
      occurredAt: occurredAt || new Date().toISOString(),
      reporterContact: reporterContact || undefined,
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
      const json = (await res.json()) as ApiResponse<unknown>;

      if (!res.ok || !json.success) {
        setFeedback({
          type: "error",
          message:
            json.error?.message ??
            "Unable to submit report. Verify server configuration.",
        });
      } else {
        setFeedback({
          type: "success",
          message: `${isLost ? "Lost" : "Found"} item report submitted successfully.`,
        });
        setTitle("");
        setDescription("");
        setColor("");
        setBrand("");
        setFeaturesRaw("");
        setLocationArea("");
        setLocationLandmark("");
        setOccurredAt("");
        setReporterContact("");
        setExtraField("");
      }
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while submitting report.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {isLost ? "Lost Item Details" : "Found Item Details"}
        </CardTitle>
        <CardDescription>
          Provide specific physical attributes and location context to improve
          automated matching accuracy.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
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

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              id="item-brand"
              label="Brand / Make"
              placeholder="e.g., Apple, Fossil, Sony"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            />
            <Input
              id="item-color"
              label="Primary Color"
              placeholder="e.g., Matte Black"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
            <Input
              id="item-features"
              label="Distinctive Marks"
              placeholder="Comma-separated"
              hint="e.g., cracked corner, blue lanyard"
              value={featuresRaw}
              onChange={(e) => setFeaturesRaw(e.target.value)}
            />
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
              label="Contact Email or Phone"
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

          {feedback ? (
            <div
              role="status"
              className={`rounded-md border px-3.5 py-2.5 text-xs ${
                feedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              {feedback.message}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-3 border-t border-zinc-100 pt-4">
            <Button type="submit" disabled={submitting}>
              {submitting
                ? "Submitting..."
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
