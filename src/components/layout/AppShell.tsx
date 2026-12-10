"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  FileSearch,
  FolderKanban,
  LayoutDashboard,
  Menu,
  PackageCheck,
  SearchCode,
  X,
} from "lucide-react";
import { NAV_ITEMS } from "@/lib/constants";

const NAV_ICONS: Record<string, ReactNode> = {
  "/": <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  "/report-lost": <FileSearch className="h-4 w-4" aria-hidden="true" />,
  "/report-found": <PackageCheck className="h-4 w-4" aria-hidden="true" />,
  "/detective": <SearchCode className="h-4 w-4" aria-hidden="true" />,
  "/my-reports": <FolderKanban className="h-4 w-4" aria-hidden="true" />,
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const navContent = (
    <nav aria-label="Primary navigation" className="flex flex-1 flex-col gap-1 px-3 py-4">
      {NAV_ITEMS.map((item) => {
        const isActive =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            aria-current={isActive ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              isActive
                ? "bg-zinc-900 text-white"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
            }`}
          >
            {NAV_ICONS[item.href]}
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-zinc-200 bg-white lg:flex">
        <div className="flex h-14 items-center justify-between border-b border-zinc-200 px-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-zinc-900 text-xs font-semibold text-white">
              T
            </span>
            <span className="text-sm font-semibold tracking-tight text-zinc-900">
              TraceAI
            </span>
          </Link>
          <span className="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
            v0.1
          </span>
        </div>

        {navContent}

        <div className="border-t border-zinc-200 px-4 py-3">
          <p className="text-[11px] font-medium text-zinc-500">
            Lost &amp; Found Detective
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-400">
            Prompt Wars &times; NIAT-CDU
          </p>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-4 lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded bg-zinc-900 text-xs font-semibold text-white">
            T
          </span>
          <span className="text-sm font-semibold tracking-tight text-zinc-900">
            TraceAI
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-zinc-200 text-zinc-700 hover:bg-zinc-50"
        >
          {mobileOpen ? (
            <X className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Menu className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div
          id="mobile-nav-drawer"
          className="fixed inset-x-0 top-14 z-20 border-b border-zinc-200 bg-white shadow-sm lg:hidden"
        >
          {navContent}
        </div>
      ) : null}

      {/* Main Content */}
      <main className="flex-1">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
