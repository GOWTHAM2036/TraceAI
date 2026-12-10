# TraceAI — The Lost & Found Detective

An evidence-driven, AI-powered lost-and-found investigation and ownership verification platform built for the **Prompt Wars × NIAT-CDU** hackathon (**Challenge Vertical: The Lost & Found Detective**).

**Live Production URL:** [https://traceai-smoky.vercel.app](https://traceai-smoky.vercel.app)  
**Repository:** [https://github.com/GOWTHAM2036/TraceAI](https://github.com/GOWTHAM2036/TraceAI)

---

## Problem Statement Alignment

Traditional campus and community lost-and-found boards rely on manual keyword searches and unverified handovers, causing high false-negatives when descriptions vary (e.g., `"Space Gray MacBook Pro"` vs. `"Grey Apple laptop"`) and exposing sensitive contact details.

**TraceAI** transforms lost-and-found into a structured investigation workflow:
1. **Report** — Submit lost or found items via text, location/time metadata, private distinguishing attributes, or photographs (with Gemini multimodal attribute extraction and auto-fill).
2. **Investigate** — Automatically shortlist opposite-type candidates and rank them using Gemini semantic reasoning, surfacing supporting evidence, conflicting attributes, and missing information.
3. **Verify & Recover** — Generate ownership verification questions from private attributes without exposing expected answers, assess claimant responses, and require explicit human confirmation before releasing contact/handover details.

---

## System Architecture

```text
Public Routes (No Sidebar)
  / (Landing)  |  /login  |  /signup  |  /forgot-password  |  /reset-password  |  /auth/callback
                                         │
                             Supabase Auth (Email + Google OAuth PKCE)
                             HttpOnly Session Cookie (/api/auth/session)
                                         ▼
Protected Workspace (AppShell Sidebar)
  /dashboard  |  /report-lost  |  /report-found  |  /detective  |  /my-reports
                                         │
                         Next.js App Router Server APIs
  ├── /api/reports              (CRUD + duplicate check + auto-matching)
  ├── /api/reports/autofill     (Gemini structured field extraction)
  ├── /api/reports/analyze-image (Gemini Vision attribute & PII detection)
  ├── /api/detective/investigate (Shortlist + Gemini semantic ranking + history)
  ├── /api/matches              (Potential match retrieval & ownership-checked updates)
  └── /api/verification/*       (Questions, AES-256-GCM token, assessment, confirmation)
                                         │
                        ┌────────────────┴────────────────┐
                        ▼                                 ▼
              Supabase (Postgres + RLS)        Google Gemini API (Server-Only)
```

---

## AI Decision Logic

1. **Stage 1 — Deterministic Candidate Shortlisting (`src/lib/matching.ts`):**
   - Filters for active opposite-type (`lost` ↔ `found`) reports, excluding `resolved` and `archived` items.
   - Scores candidates across category, brand, color, location area/landmark, temporal proximity, distinctive feature overlap, and `visual_analysis` attributes, recording concrete `matchedSignals`, `discrepancies`, and `missingInformation`.
2. **Stage 2 — Gemini Semantic Reasoning (`src/lib/gemini/client.ts`):**
   - Evaluates the top shortlisted candidates using `gemini-3.5-flash-lite` with a strict JSON `responseSchema`, returning normalized match scores (`0–100`), confidence tiers (`high` / `medium` / `low`), supporting evidence, conflicting attributes, and recommended next actions.
   - Includes request timeouts, retries, and deterministic fallback if the AI service is temporarily unavailable.
   - **Similarity vs. Ownership:** Similarity scores are explicitly labeled as unverified AI signals and never grant ownership on their own.
3. **Stage 3 — Ownership Verification (`src/app/api/verification/*`, `src/lib/privacy.ts`):**
   - Expected answers derived from `private_attributes` are sealed in AES-256-GCM encrypted server tokens (`verificationToken`) and bound to `claimId` so claimants never see expected answers.
   - Human confirmation is strictly required before marking an item `resolved` or releasing masked contact/handover details.

---

## Security & Privacy

- **Server-Only Secrets:** `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` are never prefixed with `NEXT_PUBLIC_` and never sent to the browser.
- **Authentication & Authorization:** Protected API routes verify the authenticated Supabase user (`HttpOnly` cookie or `Authorization: Bearer` header). Mutations enforce record ownership (`user_id`), and `DELETE /api/reports` requires `x-admin-key`.
- **Open-Redirect Protection:** `sanitizeRedirectPath` restricts post-auth redirects to safe relative paths.
- **Row Level Security:** Configured in `supabase/schema.sql` and `supabase/migrations/20261210_auth_rls.sql`.

---

## Assumptions & Limitations

- **Deployment Scope:** Designed for campus/community lost-and-found desks; assumes Supabase Auth (`Email` and/or `Google OAuth`) is configured with the deployment URL in **Redirect URLs**.
- **Email Rate Limits:** Supabase's default built-in SMTP limits outgoing verification emails per hour; `src/app/signup/page.tsx` and `src/app/login/page.tsx` enforce a 60-second resend cooldown and surface rate-limit errors clearly.
- **Database Migrations:** `supabase/schema.sql` and `supabase/migrations/20261210_auth_rls.sql` should be applied in the Supabase SQL Editor; API handlers include graceful fallbacks where older schemas lack optional columns.
- **Model Availability:** Uses `gemini-3.5-flash-lite` by default (configurable via `GEMINI_MODEL`).

---

## Reproducible Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

```bash
cp .env.example .env.local
```

Set the variables in `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only)
- `GEMINI_API_KEY` (server-only)
- `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`)
- `NEXT_PUBLIC_APP_URL` (e.g., `http://localhost:3000` locally or `https://traceai-smoky.vercel.app` in production)

### 3. Apply Database Schema

Run `supabase/schema.sql` and `supabase/migrations/20261210_auth_rls.sql` in the **Supabase Dashboard → SQL Editor**.

### 4. Verify, Test & Run

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
