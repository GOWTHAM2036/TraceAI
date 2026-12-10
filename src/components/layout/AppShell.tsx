"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  FileSearch,
  FolderKanban,
  LayoutDashboard,
  Menu,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  SearchCode,
  Sparkles,
  X,
} from "lucide-react";
import { NAV_ITEMS } from "@/lib/constants";
import {
  fetchMatches,
  fetchReportsWithFallback,
  REPORTS_UPDATED_EVENT,
} from "@/lib/reports-client";

const NAV_ICONS: Record<string, ReactNode> = {
  "/": <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />,
  "/report-lost": <FileSearch className="h-4 w-4 shrink-0" aria-hidden="true" />,
  "/report-found": <PackageCheck className="h-4 w-4 shrink-0" aria-hidden="true" />,
  "/detective": <SearchCode className="h-4 w-4 shrink-0" aria-hidden="true" />,
  "/my-reports": <FolderKanban className="h-4 w-4 shrink-0" aria-hidden="true" />,
};

interface PillStyle {
  top: number;
  height: number;
  ready: boolean;
}

function TraceAILogoMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="7" fill="#18181B" />
      <circle
        cx="12.5"
        cy="12.5"
        r="5.25"
        stroke="#FFFFFF"
        strokeWidth="1.75"
      />
      <circle cx="12.5" cy="12.5" r="1.75" fill="#6366F1" />
      <path
        d="M16.5 16.5L21 21"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [reportCount, setReportCount] = useState(0);
  const [matchCount, setMatchCount] = useState(0);

  const desktopNavRef = useRef<HTMLElement | null>(null);
  const desktopLinkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [pillStyle, setPillStyle] = useState<PillStyle>({
    top: 0,
    height: 36,
    ready: false,
  });

  const syncCounts = useCallback(async () => {
    const [{ reports }, matches] = await Promise.all([
      fetchReportsWithFallback(),
      fetchMatches(),
    ]);
    setReportCount(reports.length);
    const pendingMatches = matches.filter((m) => m.status === "pending_review").length;
    setMatchCount(
      pendingMatches > 0
        ? pendingMatches
        : reports.filter((r) => r.status === "matched").length
    );
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void syncCounts();
    }, 0);
    const handler = () => {
      void syncCounts();
    };
    window.addEventListener(REPORTS_UPDATED_EVENT, handler);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(REPORTS_UPDATED_EVENT, handler);
    };
  }, [syncCounts]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const activeHref =
    NAV_ITEMS.find((item) =>
      item.href === "/"
        ? pathname === "/"
        : pathname === item.href || pathname.startsWith(`${item.href}/`)
    )?.href ?? "/";

  useLayoutEffect(() => {
    const navEl = desktopNavRef.current;
    const activeEl = desktopLinkRefs.current[activeHref];
    if (!navEl || !activeEl) return;

    const updatePill = () => {
      setPillStyle({
        top: activeEl.offsetTop,
        height: activeEl.offsetHeight,
        ready: true,
      });
    };

    const raf = window.requestAnimationFrame(updatePill);
    return () => window.cancelAnimationFrame(raf);
  }, [activeHref, collapsed]);

  const renderNavContent = (isDesktop: boolean) => {
    const isCompact = isDesktop && collapsed;

    return (
      <nav
        ref={isDesktop ? desktopNavRef : undefined}
        aria-label={isDesktop ? "Primary navigation" : "Mobile navigation"}
        className="relative flex flex-1 flex-col gap-1 px-3 py-4"
      >
        {isDesktop ? (
          <span
            aria-hidden="true"
            style={{
              transform: `translateY(${pillStyle.top}px)`,
              height: `${pillStyle.height}px`,
            }}
            className={`pointer-events-none absolute inset-x-3 top-0 z-0 rounded-lg bg-zinc-900 shadow-xs transition-[transform,height,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              pillStyle.ready ? "opacity-100" : "opacity-0"
            }`}
          />
        ) : null}

        {NAV_ITEMS.map((item) => {
          const isActive = item.href === activeHref;
          const showMyReportsPill = item.href === "/my-reports" && reportCount > 0;
          const showDetectivePill = item.href === "/detective" && matchCount > 0;

          return (
            <Link
              key={item.href}
              ref={
                isDesktop
                  ? (el) => {
                      desktopLinkRefs.current[item.href] = el;
                    }
                  : undefined
              }
              href={item.href}
              onClick={() => setMobileOpen(false)}
              aria-current={isActive ? "page" : undefined}
              title={isCompact ? item.label : undefined}
              className={`group relative z-10 flex items-center rounded-lg py-2 text-sm font-medium active:scale-[0.98] transition-[color,background-color,transform] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 ${
                isCompact ? "justify-center px-2" : "justify-between px-3"
              } ${
                isActive
                  ? isDesktop
                    ? "text-white"
                    : "bg-zinc-900 text-white shadow-xs"
                  : "text-[#52525B] hover:bg-zinc-100/80 hover:text-zinc-900"
              }`}
            >
              <span
                className={`flex min-w-0 items-center ${
                  isCompact ? "justify-center" : "gap-2.5"
                }`}
              >
                <span
                  className={`transition-[color,transform] duration-200 ${
                    !isActive && !isCompact ? "group-hover:translate-x-0.5" : ""
                  } ${
                    isActive
                      ? item.href === "/detective"
                        ? "text-indigo-300"
                        : item.href === "/report-lost"
                          ? "text-amber-300"
                          : item.href === "/report-found"
                            ? "text-emerald-300"
                            : "text-white"
                      : "text-zinc-500 group-hover:text-zinc-900"
                  }`}
                >
                  {NAV_ICONS[item.href]}
                </span>

                <span
                  className={`whitespace-nowrap transition-all duration-200 ${
                    isCompact
                      ? "pointer-events-none w-0 -translate-x-2 overflow-hidden opacity-0"
                      : "w-auto translate-x-0 opacity-100"
                  }`}
                >
                  {item.label}
                </span>
              </span>

              {!isCompact && showMyReportsPill ? (
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold leading-none transition-colors duration-200 ${
                    isActive
                      ? "bg-white/15 text-white"
                      : "border border-[#E5E7EB] bg-zinc-100 text-zinc-700"
                  }`}
                >
                  {reportCount}
                </span>
              ) : null}

              {!isCompact && showDetectivePill ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold leading-none transition-colors duration-200 ${
                    isActive
                      ? "bg-indigo-500/30 text-indigo-100"
                      : "border border-indigo-200 bg-[#EEF2FF] text-indigo-700"
                  }`}
                >
                  <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                  {matchCount}
                </span>
              ) : null}

              {isCompact && (showMyReportsPill || showDetectivePill) ? (
                <span
                  aria-hidden="true"
                  className={`absolute top-1.5 right-2 h-2 w-2 rounded-full ${
                    showDetectivePill ? "bg-indigo-500" : "bg-zinc-500"
                  }`}
                />
              ) : null}

              {isCompact ? (
                <span
                  role="tooltip"
                  className="pointer-events-none absolute left-full z-50 ml-3 whitespace-nowrap rounded-md border border-[#E5E7EB] bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-md -translate-x-1 transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100"
                >
                  {item.label}
                  {showMyReportsPill ? ` (${reportCount})` : ""}
                  {showDetectivePill ? ` (${matchCount})` : ""}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    );
  };

  const renderBrand = (isCompact = false) => (
    <Link
      href="/"
      className="flex min-w-0 items-center gap-2.5"
      onClick={() => setMobileOpen(false)}
      title={isCompact ? "TraceAI" : undefined}
    >
      <TraceAILogoMark />
      <span
        className={`whitespace-nowrap text-sm font-semibold tracking-tight text-zinc-900 transition-all duration-200 ${
          isCompact
            ? "pointer-events-none w-0 -translate-x-2 overflow-hidden opacity-0"
            : "w-auto translate-x-0 opacity-100"
        }`}
      >
        TraceAI
      </span>
    </Link>
  );

  const renderFooter = (isCompact = false) => (
    <div className="border-t border-[#E5E7EB] px-4 py-4">
      <div
        className={`overflow-hidden whitespace-nowrap transition-all duration-200 ${
          isCompact
            ? "pointer-events-none -translate-x-2 opacity-0"
            : "translate-x-0 opacity-100"
        }`}
      >
        <p className="text-[11px] font-medium text-zinc-600">
          Lost &amp; Found Detective
        </p>
        <p className="mt-0.5 text-[11px] text-zinc-400">
          Prompt Wars &times; NIAT-CDU
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFA] md:flex-row">
      {/* Collapsible Desktop Sidebar (>= 768px) */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-[#E5E7EB] bg-white transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:sticky md:top-0 md:flex md:h-screen ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div
          className={`flex h-14 items-center border-b border-[#E5E7EB] ${
            collapsed ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          {!collapsed ? renderBrand(false) : null}

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors duration-200 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {renderNavContent(true)}
        {renderFooter(collapsed)}
      </aside>

      {/* Mobile Header (< 768px) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#E5E7EB] bg-white/95 px-4 backdrop-blur-sm md:hidden">
        {renderBrand(false)}

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#E5E7EB] text-zinc-700 transition-colors duration-200 hover:bg-zinc-50 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
        >
          {mobileOpen ? (
            <X className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Menu className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </header>

      {/* Mobile Slide-Out Drawer Backdrop */}
      <div
        aria-hidden="true"
        onClick={() => setMobileOpen(false)}
        className={`fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px] transition-opacity duration-300 md:hidden ${
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      {/* Mobile Slide-Out Drawer */}
      <aside
        id="mobile-nav-drawer"
        aria-label="Mobile navigation drawer"
        aria-hidden={!mobileOpen}
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-[#E5E7EB] bg-white shadow-xl transition-[transform,visibility] duration-300 ease-out md:hidden ${
          mobileOpen ? "visible translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[#E5E7EB] px-4">
          {renderBrand(false)}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E5E7EB] text-zinc-600 transition-colors hover:bg-zinc-50 active:scale-[0.98]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {renderNavContent(false)}
        {renderFooter(false)}
      </aside>

      {/* Main Content */}
      <main className="flex-1">
        <div
          key={pathname}
          className="animate-page-enter mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
        >
          {children}
        </div>
      </main>
    </div>
  );
}
