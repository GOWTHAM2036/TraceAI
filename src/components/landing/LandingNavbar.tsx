"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { TraceAILogoMark } from "@/components/layout/TraceAILogo";

export function LandingNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E4E4E7] bg-[#FAFAFA]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[#18181B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
        >
          <TraceAILogoMark size={28} />
          <span className="text-base font-semibold tracking-tight">
            TraceAI
          </span>
        </Link>

        {/* Desktop Links */}
        <nav
          aria-label="Landing navigation"
          className="hidden items-center gap-8 md:flex"
        >
          <a
            href="#features"
            className="text-sm font-medium text-[#71717A] transition-colors hover:text-[#18181B]"
          >
            Features
          </a>
          <a
            href="#how-it-works"
            className="text-sm font-medium text-[#71717A] transition-colors hover:text-[#18181B]"
          >
            How It Works
          </a>
          <a
            href="#about"
            className="text-sm font-medium text-[#71717A] transition-colors hover:text-[#18181B]"
          >
            About
          </a>
        </nav>

        {/* Desktop Actions */}
        <div className="hidden items-center gap-3 md:flex">
          <Link
            href="/login"
            className="rounded-lg px-3.5 py-2 text-sm font-medium text-[#18181B] transition-colors hover:bg-zinc-100"
          >
            Log In
          </Link>
          <Link
            href="/signup"
            className="rounded-lg bg-[#18181B] px-4 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-zinc-800"
          >
            Get Started
          </Link>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E4E4E7] bg-white text-[#18181B] transition-colors hover:bg-zinc-50 md:hidden"
        >
          {menuOpen ? (
            <X className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Menu className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {menuOpen ? (
        <div className="border-t border-[#E4E4E7] bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-3">
            <a
              href="#features"
              onClick={() => setMenuOpen(false)}
              className="py-1 text-sm font-medium text-[#71717A] hover:text-[#18181B]"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMenuOpen(false)}
              className="py-1 text-sm font-medium text-[#71717A] hover:text-[#18181B]"
            >
              How It Works
            </a>
            <a
              href="#about"
              onClick={() => setMenuOpen(false)}
              className="py-1 text-sm font-medium text-[#71717A] hover:text-[#18181B]"
            >
              About
            </a>
            <div className="mt-2 flex flex-col gap-2 border-t border-[#E4E4E7] pt-3">
              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className="w-full rounded-lg border border-[#E4E4E7] px-4 py-2 text-center text-sm font-medium text-[#18181B] hover:bg-zinc-50"
              >
                Log In
              </Link>
              <Link
                href="/signup"
                onClick={() => setMenuOpen(false)}
                className="w-full rounded-lg bg-[#18181B] px-4 py-2 text-center text-sm font-medium text-white hover:bg-zinc-800"
              >
                Get Started
              </Link>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
