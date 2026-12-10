import Link from "next/link";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  FileText,
  Radar,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { HeroPreview } from "@/components/landing/HeroPreview";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { ScrollReveal } from "@/components/landing/ScrollReveal";
import { TraceAILogoMark } from "@/components/layout/TraceAILogo";

export default function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-[#FAFAFA] text-[#18181B]">
      <LandingNavbar />

      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-7xl px-4 pt-16 pb-20 sm:px-6 lg:px-8 lg:pt-24 lg:pb-28">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-12">
            {/* Left Column: Headline & CTAs */}
            <div className="lg:col-span-6">
              <h1 className="text-4xl font-semibold tracking-[-0.03em] text-[#18181B] sm:text-5xl lg:text-[3.25rem] lg:leading-[1.08]">
                <span className="block overflow-hidden pb-1">
                  <span className="animate-mask-rise-1 block">
                    Lost something?
                  </span>
                </span>
                <span className="block overflow-hidden pb-2">
                  <span className="animate-mask-rise-2 block">
                    Let AI{" "}
                    <span className="relative inline-block">
                      follow the clues.
                      <span
                        aria-hidden="true"
                        className="animate-marker-underline absolute right-0 -bottom-0.5 left-0 h-[3px] rounded-full bg-[#4F46E5]"
                      />
                    </span>
                  </span>
                </span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-[#71717A] sm:text-lg">
                TraceAI intelligently investigates lost and found reports,
                connects matching evidence, and helps reunite belongings with
                their rightful owners.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#4F46E5] px-5 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#4338CA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5]"
                >
                  Get started free
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center rounded-lg border border-[#E4E4E7] bg-white px-5 py-2.5 text-sm font-medium text-[#18181B] transition-colors hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18181B]"
                >
                  See how it works
                </a>
              </div>
            </div>

            {/* Right Column: Realistic AI Investigation Product Preview */}
            <div className="lg:col-span-6">
              <HeroPreview />
            </div>
          </div>
        </section>

        {/* Features Section — Editorial Alternating Layout */}
        <section
          id="features"
          className="border-t border-[#E4E4E7] bg-white py-20 lg:py-28"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5]">
                  Capabilities
                </p>
                <h2 className="mt-2.5 text-3xl font-semibold tracking-tight text-[#18181B] sm:text-4xl">
                  More than a lost-and-found platform.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-[#71717A]">
                  Every stage of the recovery pipeline is backed by structured
                  attribute extraction, semantic comparison, and privacy-first
                  verification.
                </p>
              </div>
            </ScrollReveal>

            <div className="mt-16 space-y-20 lg:space-y-24">
              {/* Feature Pair 1: Semantic Matching + Automatic Candidate Discovery */}
              <ScrollReveal>
                <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
                  <div className="space-y-8 lg:col-span-5">
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#4F46E5]">
                        <Search className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold tracking-tight text-[#18181B]">
                          AI-powered semantic matching
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#71717A]">
                          Compares lost and found descriptions by meaning,
                          synonyms, and physical context rather than brittle
                          exact-keyword filters.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#4F46E5]">
                        <Radar className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold tracking-tight text-[#18181B]">
                          Automatic candidate discovery
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#71717A]">
                          Immediately shortlists opposite-type reports when a
                          new item is logged, scoring potential matches before
                          you even open the detective view.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Product Preview 1: Candidate Shortlist */}
                  <div className="lg:col-span-7">
                    <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-5">
                      <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-3">
                        <span className="text-xs font-semibold text-[#18181B]">
                          Candidate Shortlist — Opposite-Type Scan
                        </span>
                        <span className="font-mono text-[11px] text-[#71717A]">
                          3 candidates ranked
                        </span>
                      </div>
                      <div className="mt-3 space-y-2.5">
                        <div className="flex items-center justify-between rounded-lg border border-[#E4E4E7] bg-white px-4 py-3">
                          <div className="min-w-0 pr-4">
                            <p className="truncate text-sm font-medium text-[#18181B]">
                              Black Samsung Phone in Clear Case
                            </p>
                            <p className="mt-0.5 text-xs text-[#71717A]">
                              NIAT Library &middot; Study Table 8
                            </p>
                          </div>
                          <span className="shrink-0 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-semibold text-[#059669]">
                            89/100
                          </span>
                        </div>
                        <div className="flex items-center justify-between rounded-lg border border-[#E4E4E7] bg-white px-4 py-3">
                          <div className="min-w-0 pr-4">
                            <p className="truncate text-sm font-medium text-[#18181B]">
                              Dark Android Phone near Block B
                            </p>
                            <p className="mt-0.5 text-xs text-[#71717A]">
                              Cafeteria Block B &middot; Patio
                            </p>
                          </div>
                          <span className="shrink-0 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-xs font-semibold text-[#D97706]">
                            54/100
                          </span>
                        </div>
                        <div className="flex items-center justify-between rounded-lg border border-[#E4E4E7] bg-white/70 px-4 py-3">
                          <div className="min-w-0 pr-4">
                            <p className="truncate text-sm font-medium text-[#71717A]">
                              Silver Sony WH-1000XM5 Headphones
                            </p>
                            <p className="mt-0.5 text-xs text-[#71717A]">
                              Auditorium C &middot; Different item class
                            </p>
                          </div>
                          <span className="shrink-0 rounded-md border border-[#E4E4E7] bg-zinc-50 px-2.5 py-1 font-mono text-xs font-medium text-[#71717A]">
                            14/100
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </ScrollReveal>

              {/* Feature Pair 2: Multimodal Image Analysis + Intelligent Report Auto-Fill */}
              <ScrollReveal>
                <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
                  {/* Product Preview 2: Visual Extraction & Auto-Fill */}
                  <div className="order-2 lg:order-1 lg:col-span-7">
                    <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-5">
                      <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-3">
                        <span className="text-xs font-semibold text-[#18181B]">
                          Gemini Visual &amp; Text Extraction
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4F46E5]">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          Auto-filled
                        </span>
                      </div>
                      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-lg border border-[#E4E4E7] bg-white p-3.5">
                          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                            Detected Attributes
                          </p>
                          <dl className="mt-2.5 space-y-2 text-xs">
                            <div className="flex justify-between gap-2">
                              <dt className="text-[#71717A]">Category</dt>
                              <dd className="font-medium text-[#18181B]">
                                Bags &amp; Backpacks
                              </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                              <dt className="text-[#71717A]">Brand</dt>
                              <dd className="font-medium text-[#18181B]">
                                Herschel
                              </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                              <dt className="text-[#71717A]">Primary Color</dt>
                              <dd className="font-medium text-[#18181B]">
                                Navy Blue
                              </dd>
                            </div>
                          </dl>
                        </div>
                        <div className="rounded-lg border border-[#E4E4E7] bg-white p-3.5">
                          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
                            Extracted Signals
                          </p>
                          <ul className="mt-2.5 space-y-1.5 text-xs text-[#18181B]">
                            <li className="flex items-center gap-1.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#4F46E5]" />
                              Brown leather buckle straps
                            </li>
                            <li className="flex items-center gap-1.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#4F46E5]" />
                              Enamel pin on front pocket
                            </li>
                            <li className="flex items-center gap-1.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#D97706]" />
                              Privacy check: no ID visible
                            </li>
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="order-1 space-y-8 lg:order-2 lg:col-span-5">
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#4F46E5]">
                        <Camera className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold tracking-tight text-[#18181B]">
                          Multimodal image analysis
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#71717A]">
                          Upload a photo of a found or lost item to extract
                          brand, color, visible wear patterns, and privacy
                          warnings for sensitive documents.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#4F46E5]">
                        <FileText className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold tracking-tight text-[#18181B]">
                          Intelligent report auto-fill
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#71717A]">
                          Paste a quick natural-language note and let TraceAI
                          structure the title, category, distinctive tags, and
                          location fields automatically.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </ScrollReveal>

              {/* Feature Pair 3: Evidence-Based Investigations + Ownership Verification */}
              <ScrollReveal>
                <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
                  <div className="space-y-8 lg:col-span-5">
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#4F46E5]">
                        <Scale className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold tracking-tight text-[#18181B]">
                          Evidence-based investigations
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#71717A]">
                          Every AI verdict explains itself with matched signals,
                          conflicting attributes, and missing information so
                          reviewers can make sound decisions.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] text-[#4F46E5]">
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold tracking-tight text-[#18181B]">
                          Ownership verification
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#71717A]">
                          Private clues stay hidden from public listings. TraceAI
                          generates verification questions and scores claimant
                          answers before human confirmation.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Product Preview 3: Verification Assessment */}
                  <div className="lg:col-span-7">
                    <div className="rounded-xl border border-[#E4E4E7] bg-[#FAFAFA] p-5">
                      <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-3">
                        <span className="text-xs font-semibold text-[#18181B]">
                          Ownership Challenge &amp; Assessment
                        </span>
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-[#059669]">
                          Likely Owner
                        </span>
                      </div>
                      <div className="mt-3 space-y-2.5">
                        <div className="rounded-lg border border-[#E4E4E7] bg-white p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-medium text-[#18181B]">
                              Q1: Describe the lock-screen wallpaper or hidden
                              detail.
                            </p>
                            <CheckCircle2
                              className="h-4 w-4 shrink-0 text-[#059669]"
                              aria-hidden="true"
                            />
                          </div>
                          <p className="mt-1.5 text-xs text-[#71717A]">
                            Claimant answer: &ldquo;Golden retriever puppy on a
                            blue blanket; IMEI ends in 4821.&rdquo;
                          </p>
                        </div>
                        <div className="flex items-center justify-between rounded-lg border border-[#E4E4E7] bg-white px-4 py-2.5 text-xs">
                          <span className="text-[#71717A]">
                            Handover desk &amp; contact release
                          </span>
                          <span className="font-medium text-[#18181B]">
                            Awaiting human confirmation
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="border-t border-[#E4E4E7] bg-[#FAFAFA] py-20 lg:py-28"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5]">
                  Workflow
                </p>
                <h2 className="mt-2.5 text-3xl font-semibold tracking-tight text-[#18181B] sm:text-4xl">
                  From lost report to verified recovery.
                </h2>
              </div>
            </ScrollReveal>

            <div className="relative mt-14 grid grid-cols-1 gap-8 md:grid-cols-3">
              {/* Connecting line on desktop */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-6 right-12 left-12 hidden h-px bg-[#E4E4E7] md:block"
              />

              <ScrollReveal delayMs={0}>
                <div className="relative rounded-xl border border-[#E4E4E7] bg-white p-6">
                  <span className="inline-flex h-8 items-center rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 font-mono text-xs font-semibold text-[#4F46E5]">
                    01 &mdash; Report
                  </span>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight text-[#18181B]">
                    Log the item details
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                    Describe your lost or found item using text, photographs and
                    location information.
                  </p>
                </div>
              </ScrollReveal>

              <ScrollReveal delayMs={100}>
                <div className="relative rounded-xl border border-[#E4E4E7] bg-white p-6">
                  <span className="inline-flex h-8 items-center rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 font-mono text-xs font-semibold text-[#4F46E5]">
                    02 &mdash; Investigate
                  </span>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight text-[#18181B]">
                    Cross-match with evidence
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                    TraceAI analyzes identifying attributes and compares
                    available reports using AI.
                  </p>
                </div>
              </ScrollReveal>

              <ScrollReveal delayMs={200}>
                <div className="relative rounded-xl border border-[#E4E4E7] bg-white p-6">
                  <span className="inline-flex h-8 items-center rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 font-mono text-xs font-semibold text-[#4F46E5]">
                    03 &mdash; Recover
                  </span>
                  <h3 className="mt-4 text-lg font-semibold tracking-tight text-[#18181B]">
                    Verify and reunite
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#71717A]">
                    Review potential matches, verify ownership and safely
                    recover the item.
                  </p>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* About Section */}
        <section
          id="about"
          className="border-t border-[#E4E4E7] bg-white py-20 lg:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
                <div className="lg:col-span-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5]">
                    About TraceAI
                  </p>
                  <h2 className="mt-2.5 text-3xl font-semibold tracking-tight text-[#18181B]">
                    Built for evidence-driven recovery.
                  </h2>
                </div>
                <div className="space-y-4 text-base leading-relaxed text-[#71717A] lg:col-span-7">
                  <p>
                    Traditional lost-and-found systems rely on static
                    spreadsheets, fragmented campus noticeboards, and manual
                    keyword searches that miss obvious matches when two people
                    describe the same item differently.
                  </p>
                  <p>
                    TraceAI transforms that process into an intelligent,
                    evidence-driven investigation workflow &mdash; pairing
                    multimodal attribute extraction with transparent match
                    scoring and privacy-preserving ownership checks before any
                    handover occurs.
                  </p>
                  <p className="text-sm font-medium text-[#18181B]">
                    Developed for Prompt Wars &times; NIAT-CDU.
                  </p>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* Final Call to Action */}
        <section className="border-t border-[#E4E4E7] bg-[#FAFAFA] py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal>
              <div className="rounded-xl border border-[#E4E4E7] bg-white px-6 py-12 text-center shadow-xs sm:px-12 lg:py-16">
                <h2 className="text-3xl font-semibold tracking-tight text-[#18181B] sm:text-4xl">
                  Lost doesn&apos;t have to mean gone.
                </h2>
                <p className="mx-auto mt-3 max-w-xl text-base text-[#71717A]">
                  Find what matters with intelligent, evidence-driven
                  investigations.
                </p>
                <div className="mt-8 flex justify-center">
                  <Link
                    href="/signup"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#18181B] px-6 py-3 text-sm font-medium text-white shadow-xs transition-colors hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18181B]"
                  >
                    Create your account
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E4E4E7] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <TraceAILogoMark size={24} />
            <div>
              <p className="text-sm font-semibold text-[#18181B]">TraceAI</p>
              <p className="text-xs text-[#71717A]">
                Prompt Wars &times; NIAT-CDU &middot; &copy; 2026
              </p>
            </div>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-6 text-sm text-[#71717A]"
          >
            <a href="#features" className="transition-colors hover:text-[#18181B]">
              Features
            </a>
            <a href="#about" className="transition-colors hover:text-[#18181B]">
              About
            </a>
            <Link href="/privacy" className="transition-colors hover:text-[#18181B]">
              Privacy
            </Link>
            <a
              href="https://github.com/GOWTHAM2036/TraceAI"
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-[#18181B]"
            >
              GitHub
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
