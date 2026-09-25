# UCR Cricket

The UCR Cricket club website plus **Pulse**, a small members app for groups and events.

- `app/(cricket)/`: the public site (home, roster, coaching, timeline, sponsor, contact). These pages are statically rendered.
- `app/pulse/`: Pulse, the members app (Supabase auth, groups, invites, recurring events). These pages are rendered on the server for each request.

Built with Next.js 16 (App Router), React 19, Tailwind CSS 4, Framer Motion and Supabase. The site deploys on Vercel.

## Setup

Use Node 22 or later.

```bash
npm install
```

Pulse needs these values in a `.env` file. Git ignores it, so never commit it.

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

## Run

```bash
npm run dev      # http://localhost:3000 (Pulse is at /pulse)
npm run build    # production build
npm start        # serve the production build
```

## Check

```bash
npm run lint       # ESLint (Next core-web-vitals and TypeScript rules)
npm run typecheck  # tsc --noEmit
npm test           # node:test smoke tests for Pulse's pure helpers (no network)
```
