import type { HTMLAttributes } from "react";

type BadgeVariant =
  | "neutral"
  | "info"
  | "success"
  | "warning"
  | "danger"
  | "lost"
  | "found"
  | "detective";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral: "bg-zinc-100 text-zinc-700 border-[#E5E7EB]",
  info: "bg-sky-50 text-sky-800 border-sky-200",
  success: "bg-[#ECFDF5] text-emerald-800 border-emerald-200",
  warning: "bg-[#FFFBEB] text-amber-800 border-amber-200",
  danger: "bg-red-50 text-red-800 border-red-200",
  lost: "bg-[#FFFBEB] text-amber-800 border-amber-300/80",
  found: "bg-[#ECFDF5] text-emerald-800 border-emerald-300/80",
  detective: "bg-[#EEF2FF] text-indigo-700 border-indigo-200",
};

export function Badge({
  variant = "neutral",
  className = "",
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${BADGE_CLASSES[variant]} ${className}`}
      {...props}
    />
  );
}
