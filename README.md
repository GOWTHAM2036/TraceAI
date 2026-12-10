# TraceAI — The Lost & Found Detective

An evidence-driven, AI-powered lost-and-found investigation and ownership verification platform built for **Prompt Wars x NIAT-CDU**.

## Key Capabilities

1. **Automatic Opposite-Type Matching (`/api/reports`, `/api/matches`, `src/lib/matching.ts`)**
   - Automatically retrieves active opposite-type (`lost` <-> `found`) reports whenever a new report is submitted.
   - Shortlists candidates deterministically using category, brand, color, location, temporal proximity, and distinctive feature overlap.
   - Ranks shortlisted candidates via Gemini (`gemini-3.5-flash-lite`) semantic reasoning with timeouts, retries, and deterministic fallback.
   - Persists unique match pairs in Supabase `potential_matches` and clearly distinguishes **AI Similarity Score (unverified)** from **Verified Ownership**.

2. **Multimodal Photo Intelligence (`/api/reports/analyze-image`)**
   - Validates image formats (`JPEG`, `PNG`, `WebP`) and upload sizes (<= 5 MB).
   - Uses Gemini multimodal vision to extract strictly visible item characteristics without fabricating unobservable details.
   - Detects potential sensitive information in photos (IDs, faces, phone numbers) and lets users review, edit, and apply extracted attributes before submission.

3. **Intelligent Ownership Verification (`/api/verification/questions`, `/assess`, `/confirm`)**
   - Generates targeted verification questions from item attributes and hidden `private_attributes`.
   - Protects expected answers inside AES-256-GCM encrypted server tokens (`src/lib/privacy.ts`) — never exposed to claimants.
   - Evaluates claimant answers with evidence-by-evidence alignment and **requires explicit human custodian confirmation** before marking any item as recovered or releasing contact/handover details.

4. **AI Detective Workspace (`/detective`, `/api/detective/investigate`)**
   - Displays actual execution stages, ranked candidate matches, **Matching Evidence**, **Conflicting Attributes**, **Missing Information**, and **Recommended Next Actions**.
   - Persists and displays **Investigation History** from Supabase `investigations`.

5. **Privacy, Duplicate Detection & Polish**
   - Masks reporter contact details (`maskedContact`) and strips `private_attributes` from public list endpoints.
   - Detects duplicate report submissions within 24 hours (`409 DUPLICATE_REPORT`).
   - Features a custom SVG TraceAI logo, responsive collapsible sidebar, and a clearly labeled demonstration dataset.

## Tech Stack

- **Framework:** Next.js 16 (App Router) + TypeScript
- **Styling:** Tailwind CSS
- **AI:** Google Gemini API (`@google/genai`, server-side only)
- **Database & Storage:** Supabase (`@supabase/supabase-js`)
- **Deployment:** Vercel

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

Required variables:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only)
- `GEMINI_API_KEY` (server-only, never prefix with `NEXT_PUBLIC_`)
- `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`)

### 3. Database Schema

Run `supabase/schema.sql` in your Supabase Dashboard SQL Editor to provision `reports`, `potential_matches`, `investigations`, and `ownership_claims` with Row Level Security enabled.

### 4. Type Check, Lint, Build & Run

```bash
npm run typecheck
npm run lint
npm run build
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
