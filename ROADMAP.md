# Roadmap

## Current state (2026-09-25)

What works:

- **Public club site** under `app/(cricket)/` — home, roster, coaching, timeline, sponsor, contact. All six are statically prerendered (`npm run build` marks them `○ Static`).
- **Pulse** under `app/pulse/` — login via Supabase (OAuth code exchange in `app/pulse/auth/callback/route.ts`), dashboard, groups with members, invites, recurring events and votes, profile and settings. All Pulse routes are server-rendered per request (`ƒ Dynamic`). `proxy.ts` refreshes the Supabase session through `lib/pulse/supabase/middleware.ts` for `/pulse/*` only.
- Pulse redirects go through `ensurePulsePath` in `lib/pulse/routing.ts`, which rejects `//host` and absolute-URL open redirects.
- The four findings from `code-review-update-ui-redesign-2026-04-20.md` are closed: commit `3a985de` closed 2, 3 and 4; finding 1 (double nav) is closed because no page imports `TopNav` any more.

How that was verified on 2026-09-25, on commit `3a985de`:

| Check | Command | Result |
|---|---|---|
| Smoke tests | `npm test` | 5 pass, 0 fail (`tests/pulse-lib.test.mjs`: routing + recurrence helpers) |
| Lint | `npm run lint` | clean |
| Types | `npm run typecheck` | clean |
| Build | `npm run build` | 15 routes compiled (7 static, 8 dynamic) plus the proxy middleware |

Not verified in this pass: no browser walkthrough of Pulse against a live Supabase project, and no deploy check. `main` of `cricketucr/ucrcricket` auto-deploys on Vercel, and this pass committed without pushing.

## Known gaps and bugs

- `components/pulse/top-nav.tsx` is dead code. Nothing imports it (`grep -rn top-nav app components lib` matches only the file itself); it was the source of the double-nav finding.
- `public/_redirects` (`/* /index.html 200`) is a Vite/SPA-era leftover that Next.js now serves as a plain static file. Harmless, stale.
- `code-review-update-ui-redesign-2026-04-20.md` sits at the repo root although all four findings are closed.
- `package-lock.json` is gitignored (`.gitignore` has a bare `package-lock.json` line), so `npm install` is not reproducible across machines and Vercel resolves versions fresh on each deploy.
- **No Supabase schema in this repo.** The tables and RLS policies Pulse depends on (`profiles`, `groups`, `group_members`, `group_membership_history`, `invites`, `events`, `votes`) exist only in the standalone repo `TeleVision05/Pulse` (`supabase/schema.sql`, `supabase/seed.sql`, `docs/supabase-setup.md`, `docs/vercel-deploy.md`).
- `app/pulse/actions/events.ts` is behind the standalone copy. Pulse's `app/actions/events.ts` rejects a `timezoneOffsetMinutes` outside ±840 and range-checks month, day, hour and minute before building a date; the copy here only checks `Number.isNaN`.
- The standalone repo has `tests/events.test.ts` and `tests/utils.test.ts`. This repo's `tests/pulse-lib.test.mjs` covers routing and recurrence, but nothing exercises `lib/pulse/utils.ts`.
- `NEXT_PUBLIC_APP_URL` falls back to `""` in `components/pulse/group/invite-panel.tsx`, so with the variable unset the copied invite link is a relative path (`/pulse/invite/<token>`), not a shareable URL. `lib/pulse/supabase/env.ts` throws for the two Supabase variables but nothing checks this one.
- `origin/joinGroupRequests` (`e9440f7`, 2026-04-21) adds join-request handling and was never merged. `main` has no join-request code (`grep -rn 'join_request\|joinRequest' app lib components` returns nothing).
- No pre-commit hook. Lint and typecheck run only when someone remembers to.
- `.claude/settings.json` holds permission entries with absolute paths from another contributor's machine (`/Users/advaithtontalapur/...`), so they never match here.
- Two low-confidence leftovers from the April review are still open: `AnimatedCounter` in `components/ui/count-up.tsx` renders `0` before hydration and does not reset `count` when `target` changes; the grain overlay in `app/globals.css` sits at `z-index: 9999`, above the `z-50` modals and toasts.

## Milestones

### M1 — Repo hygiene and reproducible installs

- [ ] Track `package-lock.json`: remove the ignore line and commit the lockfile so Vercel and contributors install identical versions.
- [ ] Add a pre-commit hook (husky + lint-staged or equivalent) that runs `eslint` and `tsc --noEmit` on staged files.
- [ ] Delete `components/pulse/top-nav.tsx` and `public/_redirects`; move `code-review-update-ui-redesign-2026-04-20.md` under `docs/`.
- [ ] Replace the machine-specific entries in `.claude/settings.json` with relative ones, or drop the file.
- **Done when:** a fresh `git clone && npm ci && npm run build` succeeds on a second machine, and a commit containing a lint error is rejected by the hook (paste the hook output in the PR).

### M2 — Finish the Pulse migration (parity with `TeleVision05/Pulse`)

- [ ] Copy `supabase/schema.sql`, `supabase/seed.sql`, `docs/supabase-setup.md` and `docs/vercel-deploy.md` from the standalone repo into `supabase/` and `docs/` here, adjusting the callback URL to `/pulse/auth/callback`.
- [ ] Port the stricter date and timezone validation from Pulse's `app/actions/events.ts` into `app/pulse/actions/events.ts`.
- [ ] Port `tests/utils.test.ts` from Pulse into `tests/` and add a case for the timezone validation.
- [ ] Re-run `diff -rq ~/Documents/Git/Pulse/lib lib/pulse` (and the same for `app` and `components`) and confirm every remaining difference is a `/pulse` path prefix, an `@pulse/` alias or a design-token change, not behaviour.
- [ ] Fail fast when `NEXT_PUBLIC_APP_URL` is unset in production, or document the relative-link fallback.
- **Done when:** `npm test` covers utils and event validation and passes, and a browser walkthrough on the Vercel preview URL completes login → create group → copy invite → create recurring event → vote, with a screenshot of each step attached to the PR.

### M3 — Decide `joinGroupRequests`

- [ ] Review `origin/joinGroupRequests` (`e9440f7`) against `main`: it predates the UI redesign and the lint-config fix, so expect conflicts in the group pages.
- [ ] Either merge it (with any schema changes added to `supabase/schema.sql`) or close it and record the reason here.
- **Done when:** the branch is merged or deleted on `cricketucr/ucrcricket`; if merged, the join-request flow is part of the M2 walkthrough.

### M4 — Retire the standalone Pulse repo

- [ ] Confirm the Supabase project's Redirect URLs include `<production origin>/pulse/auth/callback`, then remove the standalone app's callback URL.
- [ ] Delete the standalone Pulse Vercel project once the `/pulse` callback is live.
- [ ] Archive `TeleVision05/Pulse` on GitHub with a README note pointing here; keep it read-only for history.
- [ ] Mark `docs/superpowers/*` as historical: their "never touch `main`, work on `migration-test`" constraints no longer apply.
- **Done when:** `gh repo view TeleVision05/Pulse --json isArchived` reports `true`, and a login on the production `/pulse` URL completes end to end (screenshot).

### M5 — Site polish and a public-page guard

- [ ] Fix the two review leftovers if they matter: `AnimatedCounter` reset on target change and the `0` flash; grain overlay z-index versus `z-50` modals.
- [ ] Add a smoke check for the public routes (status 200 and page title for `/`, `/roster`, `/coaching`, `/timeline`, `/sponsor`, `/contact`) so a broken static page fails before deploy.
- **Done when:** the check fails when one public page is deliberately broken, and passes again after the revert, with both runs' output in the PR.

## Won't do / out of scope

- Moving the public pages to a CMS. They stay as hardcoded TSX.
- Redesigning the Supabase schema. The migration copies the existing Pulse schema as is.
- New Pulse features beyond parity with the standalone repo (the 2026-04-15 spec's out-of-scope list still stands).
- Moving the deploy off Vercel or away from `cricketucr/ucrcricket`.

## Open questions for the owner

1. Does this repo stay under the `cricketucr` org (whose `main` auto-deploys on Vercel), or should a copy live under `TeleVision05`? This pass committed only and pushed nothing.
2. Which Vercel project is production and what is its origin? The 2026-04-15 spec assumed `ucrcricket.vercel.app`; `NEXT_PUBLIC_APP_URL` must match it or invite links break.
3. Is the `joinGroupRequests` work still wanted, or should the branch be closed?
4. Archive or delete `TeleVision05/Pulse` after M4? Archiving is reversible; deleting is not.
5. Is `package-lock.json` gitignored on purpose (for example, a contributor uses a different package manager)?
