import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { LandingNavbar } from "@/components/landing/LandingNavbar";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#18181B]">
      <LandingNavbar />

      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#71717A] transition-colors hover:text-[#18181B]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>

        <div className="mt-8 rounded-xl border border-[#E4E4E7] bg-white p-6 shadow-xs sm:p-10">
          <div className="flex items-center gap-2.5 text-[#4F46E5]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Privacy &amp; Safety
            </span>
          </div>

          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#18181B]">
            Privacy-first lost &amp; found investigations
          </h1>

          <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#71717A]">
            <p>
              TraceAI is designed to help reunite belongings with their owners
              without exposing sensitive personal information in public listings.
            </p>
            <div>
              <h2 className="text-base font-semibold text-[#18181B]">
                1. Masked Contact Details
              </h2>
              <p className="mt-1">
                Reporter email addresses and phone numbers are masked in public
                report feeds and match summaries. Direct contact information is
                only released after ownership verification and explicit human
                confirmation.
              </p>
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#18181B]">
                2. Private Verification Clues
              </h2>
              <p className="mt-1">
                Private identifying details (such as lock-screen photos,
                serial-number digits, or bag contents) are stored separately
                from public descriptions and used solely to generate ownership
                challenge questions.
              </p>
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#18181B]">
                3. Account &amp; Data Access
              </h2>
              <p className="mt-1">
                Authentication is powered by Supabase Auth with Row Level
                Security. Users can only modify or resolve reports associated
                with their authenticated account.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
