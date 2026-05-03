# Workflows

## Purpose

Provide repeatable playbooks for the most common kinds of changes in this repo.

## When To Read

- Read when implementing a change, not just analyzing architecture.
- Especially important for schema changes, shared contract changes, scan-flow changes, and dependency updates.

## Primary Source Files

- `package.json`
- `apps/web/package.json`
- `apps/mobile/package.json`
- `packages/shared/package.json`
- `packages/api-client/package.json`
- `packages/supabase/migrations/*.sql`
- `packages/supabase/functions/*/index.ts`

## Update This Doc If You Change

- standard verification order
- dependency update process
- schema or Edge Function implementation flow
- shared package change process

## Change A Shared Schema Or Type

1. Update the contract in `packages/shared`.
2. Check all known consumers in `apps/web`, `apps/mobile`, and `packages/api-client`.
3. Keep top-level shared exports cross-platform safe.
4. Run:
   - `pnpm --filter @bonuscard/shared build`
   - `pnpm -r typecheck`
   - `pnpm -r test`

## Change Web UI Or Dashboard Behavior

1. Load `docs/ai/05-frontend-conventions.md`.
2. Use existing Next + Supabase helper patterns.
3. Reuse shared validation/types where available.
4. Run targeted web checks, then broader checks if the change crosses package boundaries.

Suggested verification:

- `pnpm --filter @bonuscard/web typecheck`
- `pnpm --filter @bonuscard/web test`

## Change Mobile UI / Auth / Scan Behavior

1. Load `docs/ai/05-frontend-conventions.md` and `docs/ai/08-known-risks.md`.
2. Preserve Expo-compatible dependency assumptions.
3. Treat auth, offline queue, and scan flows as sensitive.
4. Run targeted mobile checks, then broader checks if shared/backend contracts changed.

Suggested verification:

- `pnpm --filter @bonuscard/mobile typecheck`
- `pnpm --filter @bonuscard/mobile test`

## Change Supabase Schema Or RPCs

1. Load `docs/ai/04-data-model.md` and `docs/ai/06-backend-conventions.md`.
2. Make the change in a migration.
3. Check app and Edge Function callers.
4. Update AI docs if the domain contract or flow changes.
5. Run typechecks/tests that cover the affected packages and any backend-adjacent code paths.

Suggested verification for dashboard/reporting RPC changes:

- `pnpm --filter @bonuscard/supabase test`
- `pnpm --filter @bonuscard/web typecheck`
- `pnpm --filter @bonuscard/web build`

## Onboard A Business

1. Load `docs/ai/04-data-model.md` and `docs/ai/10-decisions.md` (Decisions 015–019).
2. The end-to-end happy path lives in `apps/web/src/app/api/onboarding/complete/route.ts`:
   - `complete_business_onboarding()` RPC creates/updates `businesses`, generates the AES key, and inserts the first published `business_locations` row under one row lock.
   - On success, `seedLocationAndBusinessLogo()` (`apps/web/src/lib/places/storage.ts`) fetches the Google Place photo once and uploads it to **both** Storage destinations: `business-photos/places/{place_id}.jpg` (location cache) and `business-logos/{business_id}/logo` (business identity image).
   - The route then writes `business_locations.{photo_url, photo_cached_at}` and `businesses.logo_url` from the resulting public URLs.
3. Logo seed failures are logged but **never fail onboarding** — the owner can upload a custom logo from Settings, and `apps/web/scripts/backfill-place-photos.mjs` is the idempotent retro tool for both buckets.
4. Custom logo lifecycle on the dashboard:
   - Settings → `BusinessForm` → `<LogoUploadField>` does a browser-side `supabase.storage.from('business-logos').upload(...)` (RLS-gated), then `supabase.from('businesses').update({ logo_url })`.
   - Remove deletes the file via `storage.remove([...])` then sets `logo_url = null` so the surfaces fall back to the deterministic-initials chip.
   - The render contract everywhere is `logo_url ?? initials` — there is no two-step fallback chain.

## Change An Edge Function

1. Identify whether the function is a public entrypoint or internal orchestration path.
2. Preserve auth, rate limiting, replay protection, and backend handoff rules.
3. Keep orchestration thin if core invariants already live in SQL.
4. Re-check any affected app client, function caller, and related SQL/RPC expectations.

## Update Dependencies

### General

1. Prefer removing unused packages before upgrading.
2. Verify whether a dependency is direct, peer/runtime-required, or only indirectly referenced.
3. After updates, run typecheck and test across the affected scope.

### Mobile / Expo

1. Do not bump mobile packages arbitrarily to latest npm versions.
2. Align the mobile stack through Expo-compatible versions.
3. Use Expo-aware alignment tools when adjusting the mobile dependency graph.

## Documentation Maintenance

Update the AI docs when a change affects:

- product behavior
- stack/runtime assumptions
- architecture or boundaries
- schema/entities/RPCs
- implementation conventions
- known risks or intentional decisions
