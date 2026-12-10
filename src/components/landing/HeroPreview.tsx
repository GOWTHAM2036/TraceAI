"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Laptop,
  MapPin,
  ShieldCheck,
} from "lucide-react";

const TARGET_SCORE = 92;

export function HeroPreview() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [score, setScore] = useState(0);
  const [activeTab, setActiveTab] = useState<"evidence" | "verification">(
    "evidence"
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      const raf = window.requestAnimationFrame(() => setScore(TARGET_SCORE));
      return () => window.cancelAnimationFrame(raf);
    }

    let rafId = 0;
    let started = false;

    const startCountUp = () => {
      if (started) return;
      started = true;
      const durationMs = 1100;
      const startTime = performance.now();

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / durationMs, 1);
        // Smooth cubic ease-out
        const eased = 1 - Math.pow(1 - progress, 3);
        setScore(Math.round(eased * TARGET_SCORE));
        if (progress < 1) {
          rafId = window.requestAnimationFrame(tick);
        }
      };

      rafId = window.requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            startCountUp();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="rounded-xl border border-[#E4E4E7] bg-white shadow-sm"
    >
      {/* Window Header */}
      <div className="flex items-center justify-between border-b border-[#E4E4E7] px-4 py-3">
        <div className="flex items-center gap-2">
          <Laptop className="h-4 w-4 text-[#4F46E5]" aria-hidden="true" />
          <span className="text-xs font-semibold tracking-tight text-[#18181B]">
            AI Investigation Case #408
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-[#059669]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
          Potential Match
        </span>
      </div>

      {/* Match Score Bar */}
      <div className="border-b border-[#E4E4E7] bg-[#FAFAFA] px-4 py-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
              Example AI Match Score
            </p>
            <p className="mt-0.5 text-xs text-[#71717A]">
              Semantic + attribute cross-check
            </p>
          </div>
          <div className="text-right font-mono">
            <span className="text-2xl font-semibold tracking-tight text-[#18181B] tabular-nums">
              {score}
            </span>
            <span className="text-sm font-medium text-[#71717A]">/100</span>
          </div>
        </div>
        <div
          className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E4E4E7]"
          role="progressbar"
          aria-valuenow={score}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Example AI match score"
        >
          <div
            className="h-full rounded-full bg-[#4F46E5]"
            style={{ width: `${score}%` }}
          />
        </div>
      </div>

      {/* Side-by-side Lost & Found Reports */}
      <div className="grid grid-cols-1 divide-y divide-[#E4E4E7] border-b border-[#E4E4E7] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#D97706]">
              Lost Report
            </span>
            <span className="font-mono text-[11px] text-[#71717A]">14:10</span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-[#18181B]">
            MacBook Pro 14&quot; (Space Black)
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
            Left in a charcoal sleeve with a small geometric sticker on the top
            lid and a compact USB-C hub.
          </p>
          <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#71717A]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#71717A]" aria-hidden="true" />
            <span>NIAT Library, 2nd Floor</span>
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#059669]">
              Found Report
            </span>
            <span className="font-mono text-[11px] text-[#71717A]">16:25</span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-[#18181B]">
            Space Black Apple Laptop 14&quot;
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
            Recovered inside dark felt sleeve on quiet study desk. Minimalist
            geometric decal on aluminum lid.
          </p>
          <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#71717A]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#71717A]" aria-hidden="true" />
            <span>Held at Library Circulation Desk</span>
          </div>
        </div>
      </div>

      {/* Interactive Tabs for Evidence vs Verification */}
      <div
        role="tablist"
        aria-label="Investigation details"
        className="flex border-b border-[#E4E4E7] px-4"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "evidence"}
          onClick={() => setActiveTab("evidence")}
          className={`-mb-px border-b-2 py-2.5 pr-4 text-xs font-medium transition-colors ${
            activeTab === "evidence"
              ? "border-[#4F46E5] text-[#18181B]"
              : "border-transparent text-[#71717A] hover:text-[#18181B]"
          }`}
        >
          Evidence Analysis
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "verification"}
          onClick={() => setActiveTab("verification")}
          className={`-mb-px border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
            activeTab === "verification"
              ? "border-[#4F46E5] text-[#18181B]"
              : "border-transparent text-[#71717A] hover:text-[#18181B]"
          }`}
        >
          Ownership Check
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === "evidence" ? (
        <div className="space-y-3 p-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Supporting Evidence
            </p>
            <ul className="mt-2 space-y-1.5">
              <li className="flex items-start gap-2 text-xs text-[#18181B]">
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]"
                  aria-hidden="true"
                />
                <span>
                  Exact model, 14-inch chassis, and Space Black finish match
                </span>
              </li>
              <li className="flex items-start gap-2 text-xs text-[#18181B]">
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]"
                  aria-hidden="true"
                />
                <span>
                  Geometric lid sticker and dark sleeve reported by both parties
                </span>
              </li>
              <li className="flex items-start gap-2 text-xs text-[#18181B]">
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]"
                  aria-hidden="true"
                />
                <span>
                  Same building zone (NIAT Library, 2nd Floor Quiet Zone)
                </span>
              </li>
            </ul>
          </div>

          <div className="border-t border-[#E4E4E7] pt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
              Conflicting Attributes
            </p>
            <ul className="mt-2 space-y-1.5">
              <li className="flex items-start gap-2 text-xs text-[#71717A]">
                <AlertTriangle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D97706]"
                  aria-hidden="true"
                />
                <span>
                  USB-C hub in sleeve pocket not mentioned in found report
                </span>
              </li>
            </ul>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5 p-4">
          <div className="flex items-start gap-2.5 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-[#4F46E5]"
              aria-hidden="true"
            />
            <div className="text-xs">
              <p className="font-medium text-[#18181B]">
                AI-generated ownership challenge
              </p>
              <p className="mt-1 text-[#71717A]">
                Before releasing contact details, the claimant must verify
                private attributes such as the lock-screen user account name or
                the accessory tucked inside the sleeve pocket.
              </p>
            </div>
          </div>
          <p className="text-[11px] text-[#71717A]">
            Final recovery always requires explicit human confirmation at the
            handover desk.
          </p>
        </div>
      )}
    </div>
  );
}
