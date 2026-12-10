# TraceAI — The Lost & Found Detective

AI-powered lost-and-found investigation and matching platform built for the **Prompt Wars x NIAT-CDU** hackathon.

## Tech Stack

- **Framework:** Next.js (App Router) + TypeScript
- **Styling:** Tailwind CSS
- **AI:** Google Gemini API (`@google/genai`, server-side only)
- **Database & Storage:** Supabase (`@supabase/supabase-js`)
- **Deployment:** Vercel

## Directory Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── detective/investigate/route.ts   # Server-side Gemini investigation endpoint
│   │   ├── health/route.ts                  # Service configuration & health check
│   │   └── reports/route.ts                 # Lost/Found reports CRUD endpoint
│   ├── detective/page.tsx                   # AI Detective workspace
│   ├── my-reports/page.tsx                  # User's submitted reports
│   ├── report-found/page.tsx                # Found item intake form
│   ├── report-lost/page.tsx                 # Lost item intake form
│   ├── globals.css
│   ├── layout.tsx                           # Root layout with AppShell
│   └── page.tsx                             # Dashboard overview
├── components/
│   ├── layout/AppShell.tsx                  # Responsive sidebar + mobile drawer
│   ├── reports/ReportForm.tsx               # Shared lost/found report form
│   └── ui/                                  # Button, Card, Badge, FormField, EmptyState, PageHeader
├── lib/
│   ├── constants.ts                         # Navigation & category constants
│   ├── env.ts                               # Environment accessors & readiness checks
│   ├── gemini/client.ts                     # Server-only Gemini client
│   └── supabase/                            # Browser & server Supabase clients
└── types/
    └── traceai.ts                           # Core TypeScript domain models
```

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

### 3. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 4. Type Check, Lint & Build

```bash
npm run typecheck
npm run lint
npm run build
```

## Vercel Deployment

1. Push the repository to GitHub (public repository).
2. Import the project in Vercel.
3. Add all variables from `.env.example` in **Project Settings → Environment Variables**.
4. Deploy.
