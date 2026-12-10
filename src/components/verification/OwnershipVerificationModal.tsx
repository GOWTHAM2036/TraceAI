"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import { notifyReportsUpdated } from "@/lib/reports-client";
import type {
  ApiResponse,
  ClaimAssessmentResult,
  ClaimConfirmationResult,
  VerificationChallengeResponse,
} from "@/types/traceai";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/FormField";

interface OwnershipVerificationModalProps {
  open: boolean;
  foundReportId: string;
  foundItemTitle: string;
  lostReportId?: string;
  matchId?: string;
  onClose: () => void;
  onConfirmed?: () => void;
}

export function OwnershipVerificationModal({
  open,
  foundReportId,
  foundItemTitle,
  lostReportId,
  matchId,
  onClose,
  onConfirmed,
}: OwnershipVerificationModalProps) {
  const [step, setStep] = useState<
    "loading" | "questions" | "assessment" | "confirmed"
  >("loading");
  const [error, setError] = useState<string | null>(null);

  const [challenge, setChallenge] =
    useState<VerificationChallengeResponse | null>(null);
  const [claimantName, setClaimantName] = useState("");
  const [claimantContact, setClaimantContact] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submittingAnswers, setSubmittingAnswers] = useState(false);

  const [assessment, setAssessment] = useState<ClaimAssessmentResult | null>(
    null
  );
  const [confirmedBy, setConfirmedBy] = useState("");
  const [confirmationCheck, setConfirmationCheck] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmationResult, setConfirmationResult] =
    useState<ClaimConfirmationResult | null>(null);

  const loadQuestions = useCallback(async () => {
    setStep("loading");
    setError(null);
    setAssessment(null);
    setConfirmationResult(null);

    try {
      const res = await fetch("/api/verification/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ foundReportId, lostReportId, matchId }),
      });
      const json = (await res.json()) as ApiResponse<VerificationChallengeResponse>;

      if (!res.ok || !json.success || !json.data) {
        setError(
          json.error?.message ?? "Unable to generate verification questions."
        );
        setStep("questions");
        return;
      }

      setChallenge(json.data);
      const initialAnswers: Record<string, string> = {};
      json.data.questions.forEach((q) => {
        initialAnswers[q.id] = "";
      });
      setAnswers(initialAnswers);
      setStep("questions");
    } catch {
      setError("Network error while generating verification questions.");
      setStep("questions");
    }
  }, [foundReportId, lostReportId, matchId]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      void loadQuestions();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, loadQuestions]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleAssessSubmit(e: FormEvent) {
    e.preventDefault();
    if (!challenge) return;

    setSubmittingAnswers(true);
    setError(null);

    try {
      const res = await fetch("/api/verification/assess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          claimId: challenge.claimId,
          challengeToken: challenge.challengeToken,
          claimantName: claimantName.trim(),
          claimantContact: claimantContact.trim(),
          answers: challenge.questions.map((q) => ({
            questionId: q.id,
            answer: answers[q.id] ?? "",
          })),
        }),
      });

      const json = (await res.json()) as ApiResponse<ClaimAssessmentResult>;
      if (!res.ok || !json.success || !json.data) {
        setError(json.error?.message ?? "Unable to assess claim.");
      } else {
        setAssessment(json.data);
        setStep("assessment");
      }
    } catch {
      setError("Network error while assessing ownership claim.");
    } finally {
      setSubmittingAnswers(false);
    }
  }

  async function handleHumanDecision(
    decision: "confirm_recovery" | "reject"
  ) {
    if (!assessment) return;
    setConfirming(true);
    setError(null);

    try {
      const res = await fetch("/api/verification/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmationToken: assessment.confirmationToken,
          decision,
          confirmedBy: confirmedBy.trim(),
          confirmationCheck,
        }),
      });
      const json = (await res.json()) as ApiResponse<ClaimConfirmationResult>;

      if (!res.ok || !json.success || !json.data) {
        setError(json.error?.message ?? "Unable to record decision.");
      } else {
        setConfirmationResult(json.data);
        setStep("confirmed");
        notifyReportsUpdated();
        onConfirmed?.();
      }
    } catch {
      setError("Network error while confirming decision.");
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="verification-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#E5E7EB] bg-white shadow-xl">
        {/* Modal Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E5E7EB] bg-white px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#6366F1]" aria-hidden="true" />
              <h2
                id="verification-modal-title"
                className="truncate text-sm font-semibold text-zinc-900"
              >
                Ownership Verification
              </h2>
              <Badge variant="detective">Protected Flow</Badge>
            </div>
            <p className="mt-0.5 truncate text-xs text-zinc-500">
              Item: {foundItemTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ownership verification"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E5E7EB] text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {error ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-amber-300 bg-[#FFFBEB] px-3.5 py-2.5 text-xs font-medium text-amber-900"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          {step === "loading" ? (
            <div className="space-y-3 py-6 text-center">
              <Sparkles
                className="mx-auto h-6 w-6 animate-pulse text-[#6366F1]"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-zinc-800">
                Generating verification questions...
              </p>
              <p className="text-xs text-zinc-500">
                Using item attributes &amp; private clues (expected answers remain hidden on the server).
              </p>
            </div>
          ) : null}

          {step === "questions" && challenge ? (
            <form onSubmit={handleAssessSubmit} className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-lg border border-indigo-200/80 bg-[#EEF2FF]/60 p-3 text-xs text-indigo-900">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#6366F1]" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Privacy &amp; Anti-Spoofing Guard</p>
                  <p className="mt-0.5 text-indigo-800/90">
                    Expected answers and reporter contact details are never exposed during questioning.
                    Final item handover always requires human confirmation.
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  id="claimant-name"
                  label="Claimant Full Name"
                  required
                  placeholder="e.g., Alex Kumar"
                  value={claimantName}
                  onChange={(e) => setClaimantName(e.target.value)}
                />
                <Input
                  id="claimant-contact"
                  label="Claimant Email or Phone"
                  required
                  placeholder="e.g., alex@niat.edu"
                  value={claimantContact}
                  onChange={(e) => setClaimantContact(e.target.value)}
                />
              </div>

              <div className="space-y-3">
                {challenge.questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="rounded-lg border border-[#E5E7EB] bg-zinc-50/50 p-3.5"
                  >
                    <Textarea
                      id={`verif-${q.id}`}
                      label={`Question ${idx + 1}: ${q.prompt}`}
                      required
                      hint={q.hint}
                      placeholder="Enter your specific answer..."
                      value={answers[q.id] ?? ""}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [q.id]: e.target.value,
                        }))
                      }
                      className="min-h-20 bg-white"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-zinc-100 pt-3">
                <Button type="button" variant="secondary" onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submittingAnswers}
                  className="border-[#6366F1] bg-[#6366F1] text-white hover:bg-indigo-600"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  {submittingAnswers
                    ? "Assessing Evidence..."
                    : "Submit Claim for Assessment"}
                </Button>
              </div>
            </form>
          ) : null}

          {step === "assessment" && assessment ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E7EB] bg-zinc-50/70 p-4">
                <div>
                  <p className="text-xs font-medium text-zinc-500">
                    Evidence-Based Claim Score
                  </p>
                  <p className="mt-0.5 font-mono text-2xl font-bold text-zinc-900">
                    {assessment.assessmentScore}%
                  </p>
                </div>
                <Badge
                  variant={
                    assessment.verdict === "likely_owner"
                      ? "found"
                      : assessment.verdict === "needs_human_review"
                        ? "warning"
                        : "danger"
                  }
                >
                  {assessment.verdict === "likely_owner"
                    ? "Strong Evidence Alignment"
                    : assessment.verdict === "needs_human_review"
                      ? "Needs Human Review"
                      : "Insufficient Evidence"}
                </Badge>
              </div>

              <p className="text-xs leading-relaxed text-zinc-700">
                {assessment.summary}
              </p>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-zinc-800">
                  Question-by-Question Evidence Breakdown
                </p>
                {assessment.evidenceBreakdown.map((item) => (
                  <div
                    key={item.questionId}
                    className="rounded-lg border border-[#E5E7EB] bg-white p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-zinc-900">{item.question}</p>
                      <Badge
                        variant={
                          item.alignment === "match"
                            ? "found"
                            : item.alignment === "partial"
                              ? "warning"
                              : "danger"
                        }
                      >
                        {item.alignment}
                      </Badge>
                    </div>
                    <p className="mt-1 text-zinc-600">
                      <span className="font-medium text-zinc-700">Answer:</span>{" "}
                      {item.claimantAnswer}
                    </p>
                    <p className="mt-1 text-zinc-500">{item.note}</p>
                  </div>
                ))}
              </div>

              {/* Mandatory Human Custodian Confirmation Gate */}
              <div className="space-y-3 rounded-xl border border-amber-200 bg-[#FFFBEB]/60 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                  <UserCheck className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
                  Human Custodian Confirmation Required
                </div>
                {assessment.verdict === "insufficient_evidence" ? (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
                    Warning: Claimant answers scored below the evidence threshold (
                    {assessment.assessmentScore}%). Verify physical ID or additional
                    proof in person before authorizing recovery.
                  </div>
                ) : null}
                <p className="text-xs text-amber-900/90">
                  AI assessment is advisory only. A human custodian or finder must
                  confirm identity before marking this item as recovered.
                </p>

                <Input
                  id="confirmed-by"
                  label="Reviewer / Custodian Name"
                  required
                  placeholder="e.g., Campus Security Desk Officer"
                  value={confirmedBy}
                  onChange={(e) => setConfirmedBy(e.target.value)}
                  className="bg-white"
                />

                <label className="flex items-start gap-2 text-xs text-zinc-800">
                  <input
                    type="checkbox"
                    checked={confirmationCheck}
                    onChange={(e) => setConfirmationCheck(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
                  />
                  <span>
                    I confirm that I have reviewed the evidence and verified the
                    claimant&apos;s identity before authorizing recovery.
                  </span>
                </label>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={confirming || !confirmedBy.trim() || !confirmationCheck}
                    onClick={() => void handleHumanDecision("reject")}
                  >
                    <XCircle className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                    Reject Claim
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={confirming || !confirmedBy.trim() || !confirmationCheck}
                    onClick={() => void handleHumanDecision("confirm_recovery")}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                    {confirming
                      ? "Saving..."
                      : "Confirm Recovery & Release Handover"}
                  </Button>
                </div>
              </div>
            </div>
          ) : null}

          {step === "confirmed" && confirmationResult ? (
            <div className="space-y-4 py-2">
              <div
                className={`rounded-xl border p-4 ${
                  confirmationResult.decision === "confirm_recovery"
                    ? "border-emerald-200 bg-[#ECFDF5] text-emerald-950"
                    : "border-zinc-200 bg-zinc-50 text-zinc-900"
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold">
                  {confirmationResult.decision === "confirm_recovery" ? (
                    <CheckCircle2 className="h-5 w-5 text-[#10B981]" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-5 w-5 text-zinc-600" aria-hidden="true" />
                  )}
                  {confirmationResult.decision === "confirm_recovery"
                    ? "Ownership Confirmed — Item Marked Recovered"
                    : "Claim Rejected — Case Remains Open"}
                </div>
                <p className="mt-1.5 text-xs">
                  Recorded by{" "}
                  <span className="font-semibold">
                    {confirmationResult.confirmedBy}
                  </span>{" "}
                  at {new Date(confirmationResult.confirmedAt).toLocaleString()}.
                </p>

                {confirmationResult.decision === "confirm_recovery" ? (
                  <div className="mt-3 space-y-1 rounded-lg border border-emerald-200/80 bg-white/80 p-3 text-xs">
                    <p>
                      <span className="font-semibold">Handover Location:</span>{" "}
                      {confirmationResult.handoverLocation ??
                        "Coordinate via released contact"}
                    </p>
                    <p>
                      <span className="font-semibold">Authorized Contact:</span>{" "}
                      {confirmationResult.releasedContact ??
                        "Not provided by finder"}
                    </p>
                  </div>
                ) : null}
              </div>

              <div className="flex justify-end">
                <Button type="button" onClick={onClose}>
                  Done
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
