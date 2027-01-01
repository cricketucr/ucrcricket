# UCR Cricket

The UCR Cricket club website plus **Pulse**, a small members app for groups, invites, recurring events and votes.

**Status:** working. The public site and Pulse both build, lint, typecheck and pass the smoke tests (checked 2026-09-25). Pulse is mid-migration from the standalone `TeleVision05/Pulse` repo; the remaining steps are in [ROADMAP.md](ROADMAP.md).

- `app/(cricket)/`: the public site (home, roster, coaching, timeline, sponsor, contact). Statically prerendered.
- `app/pulse/`: Pulse (Supabase auth, groups, invites, recurring events, votes). Server-rendered per request. `proxy.ts` refreshes the Supabase session for `/pulse/*` only.
- `lib/pulse/` and `components/pulse/`: Pulse helpers and UI, imported through the `@pulse/*` alias.

Built with Next.js 16 (App Router), React 19, Tailwind CSS 4, Framer Motion and Supabase. Deploys on Vercel from `main` of `cricketucr/ucrcricket`.

## Install

Use Node 22 or later.

```bash
npm install
```

## Configure

Copy `.env.example` to `.env` (git ignores `.env`) and fill in the values. Only Pulse reads them; the public pages need none.

| Variable | Read by | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `lib/pulse/supabase/env.ts` | Required. Pulse throws without it. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `lib/pulse/supabase/env.ts` | Required. Pulse throws without it. |
| `NEXT_PUBLIC_APP_URL` | `components/pulse/group/invite-panel.tsx` | Public origin for shareable invite links. Falls back to `""`, which makes copied links relative. |

The Supabase schema and RLS policies Pulse needs currently live in the standalone repo (`TeleVision05/Pulse`, `supabase/schema.sql`). Bringing them here is on the roadmap.

## Run

```bash
npm run dev      # http://localhost:3000 (Pulse is at /pulse)
npm run build    # production build
npm start        # serve the production build
```

## Test

```bash
npm run lint       # ESLint (Next core-web-vitals and TypeScript rules)
npm run typecheck  # tsc --noEmit
npm test           # node:test smoke tests for Pulse's pure helpers (no network)
```

## Roadmap

See [ROADMAP.md](ROADMAP.md) for the current state, known gaps and the milestones for finishing the Pulse migration and retiring the standalone repo.
