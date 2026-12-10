import Link from "next/link";
import type { ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { TraceAILogoMark } from "@/components/layout/TraceAILogo";

interface AuthSplitLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthSplitLayout({
  title,
  subtitle,
  children,
}: AuthSplitLayoutProps) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#FAFAFA] lg:grid-cols-2">
      {/* Left Branding Panel (Desktop) */}
      <div className="hidden flex-col justify-between border-r border-[#E4E4E7] bg-[#18181B] p-10 text-white lg:flex xl:p-14">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <TraceAILogoMark size={28} />
            <span className="text-base font-semibold tracking-tight">
              TraceAI
            </span>
          </Link>
        </div>

        <div className="max-w-md space-y-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
            AI Lost &amp; Found Detective
          </p>
          <h2 className="text-3xl font-semibold tracking-tight text-white">
            Evidence-driven recovery for every missing item.
          </h2>
          <p className="text-sm leading-relaxed text-zinc-400">
            Report lost or found belongings in seconds, run semantic
            cross-matching, and verify ownership before any handover takes
            place.
          </p>

          {/* Minimal Case Preview Snippet */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-200">
                Case #408 &middot; MacBook Pro 14&quot;
              </span>
              <span className="font-mono font-semibold text-emerald-400">
                92/100 Match
              </span>
            </div>
            <div className="mt-3 space-y-1.5 text-xs text-zinc-400">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                  aria-hidden="true"
                />
                <span>Space Black chassis &amp; geometric lid decal</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                  aria-hidden="true"
                />
                <span>Private ownership challenge verified</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-zinc-500">
          <span>Prompt Wars &times; NIAT-CDU</span>
          <span>&copy; 2026 TraceAI</span>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-col justify-between px-4 py-8 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#18181B] lg:hidden"
          >
            <TraceAILogoMark size={24} />
            <span>TraceAI</span>
          </Link>
          <Link
            href="/"
            className="ml-auto text-xs font-medium text-[#71717A] transition-colors hover:text-[#18181B]"
          >
            Back to home
          </Link>
        </div>

        <div className="mx-auto my-auto w-full max-w-[400px] py-10">
          <div className="mb-7">
            <h1 className="text-2xl font-semibold tracking-tight text-[#18181B]">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-[#71717A]">{subtitle}</p>
          </div>
          {children}
        </div>

        <div className="text-center text-xs text-[#71717A] lg:hidden">
          Prompt Wars &times; NIAT-CDU &middot; &copy; 2026 TraceAI
        </div>
      </div>
    </div>
  );
}
