# Backend Conventions

## Purpose

Define where backend logic belongs and how Supabase, SQL, Edge Functions, and security-sensitive flows should be changed.

## When To Read

- Read before changing schema, RLS, RPCs, Edge Functions, collection logic, account-deletion flows, or external/webhook integrations.

## Primary Source Files

- `packages/supabase/config.toml`
- `packages/supabase/migrations/*.sql`
- `packages/supabase/functions/*/index.ts`
- `packages/supabase/functions/_shared/**`
- `packages/supabase/functions/_shared/process-event.ts`

## Update This Doc If You Change

- backend ownership boundaries
- security rules
- event-processing flow
- migration conventions
- public/backend function responsibilities

## Ownership Rules

### Put logic in SQL / RPC when

- the rule must be atomic
- the rule updates multiple related tables
- the rule must be enforced consistently across entrypoints
- the rule is part of the core loyalty invariant

### Put logic in Edge Functions when

- the flow is a public or semi-public entrypoint
- the flow needs auth/session inspection outside plain SQL
- the flow needs crypto checks, rate limiting, replay protection, or integration-side orchestration
- the flow coordinates multiple backend operations before or after SQL work

### Put logic in app code when

- it is presentation logic
- it is client-side validation or UX state
- it does not need to be trusted as the final source of truth

## Security Rules

- Preserve RLS assumptions on core tables.
- Use backend/server-side paths for privileged access.
- Keep public collection entrypoints defensive: validate input, verify authenticity, rate-limit, reject replays, then hand off to the shared processor.
- Do not move trust-sensitive rules exclusively into frontend/mobile code.
- Public edge-function error responses in the collection path carry a stable machine-readable `code` (see `_shared/errors.ts` + `Errors.*` builders). Clients map `code` → i18n, never the English `error` string. Verification-class failures (HMAC/CMAC mismatch, tag unknown, counter replay) must stay collapsed into `VERIFICATION_FAILED` with identical status, body, and timing — do not split them, or attackers can learn which gate rejected a forged request.

## Storage Bucket Rules

- The canonical owner-write Storage RLS pattern lives on the `business-logos` bucket (migration `20260503182952_business_logo.sql`). New owner-scoped buckets should mirror it: folder-prefix gate via `(storage.foldername(name))[1]::uuid` joined against `(SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid()))`. Public read for authenticated + anon. No admin override unless explicitly required.
- Server-only buckets (e.g. `business-photos` for the Google Place photo cache) keep default-deny on `storage.objects` writes — the admin client (`createAdminClient()`) bypasses RLS, and that's the only write path. Don't add a permissive write policy to a server-only bucket.
- Object keys for owner-RLS buckets must include the `business_id` UUID as the first path segment so `storage.foldername(name)[1]` gates correctly. Use a stable per-business key (e.g. `{business_id}/logo`) plus `upsert: true` for atomic replace; avoid extension-bearing keys when the content type may change between uploads.

## Collection Flow Rules

- QR and NFC entrypoints should stay thin and validation-focused.
- Shared event-processing flow should remain centralized.
- Atomic card/reward updates should remain in backend transaction-safe logic.
- If a change touches event sources, card identity, or reward issuance, verify the full end-to-end path.
- Identity-based collection bonuses must be enforced across both authenticated account history and anonymous device history when both identities are known. Do not reintroduce separate first-visit eligibility checks that let the same person claim the same bonus once as a device and again as an account.
- Collection-time dedup uses `business_modifier_claims` (customer_id or device_id keys). Cross-identity dedup (anon on device A + authed on device B) is owned exclusively by the merge path: `merge_trusted_device_cards` compensates duplicate `first_visit_double` bonuses (subtract 1 stamp from the transferred total, decrement the anon event's `value` by 1 so activity RPCs and the stats matview stay consistent with the card balance, annotate event metadata, expire one anon-side reward if the subtraction crosses a threshold backwards). Do not add preemptive cross-identity claim writes in `process_collection_event`. Do not subtract `compensation_stamps` at read time in display RPCs — the `value` column is the single source of truth and is already correct post-merge.
- Treat `current_stamps` as unspent balance, not a modulo remainder.
- Issue stamp rewards only on threshold crossing; do not recreate rewards on every stamp collected above target.
- Anonymous collection may be device-bound, but reward redemption is an authenticated flow.
- Merge-on-auth should use the trusted-device reconciliation path and preserve historical events and rewards rather than replaying alternate accounting logic.
- Do not expose broad anonymous `customer_cards` table reads through RLS; use narrow read RPCs for anonymous mobile card state instead.

## Migration Rules

- Use migrations for schema changes.
- During current pre-launch development, apply schema migrations to the linked remote Supabase project as part of the task unless the user explicitly says a local Supabase environment is in use.
- Keep migration intent clear and scoped.
- Document behavioral changes in AI docs when they affect domain rules.
- Treat data migrations and security changes as higher-risk than UI-only changes.
- When extending activity-history search, keep the search inside `get_paginated_activity(...)` instead of moving it into app-side filtering. The page is server-paginated and depends on SQL to keep counts and result windows correct.

## Activity RPC Rules

- `public.get_paginated_activity(...)` is the canonical backend path for dashboard recent activity and `/dashboard/activity` history. Do not fall back to direct PostgREST relationship joins on `loyalty_events` for these pages.
- The RPC currently owns activity filtering by business, type, visit type, source, date range, and customer-name search.
- Customer-name search uses `p_search` against `profiles.full_name` and should stay backed by the trigram index on `public.profiles.full_name` for scale.

## Explore Location RPC Rules

- Mobile Explore is city-scoped. Public Explore RPCs must require `p_city_id` and must not fall back to all cities.
- Businesses are discoverable only when they have at least one active program and one `published`, map-ready `business_locations` row in the selected city.
- Public Explore reads should use `get_public_explore_cities`, `get_public_explore_businesses`, and `get_public_explore_locations_in_view` rather than broad direct table reads.
- Location visibility is status-based (`draft`, `published`, `paused`, `archived`), not a public/private boolean.
- Do not introduce a primary location. Summaries should derive from selected-city locations, nearest location when coordinates are available, or deterministic address/city ordering.

## Dashboard Reporting RPC Rules

- Dashboard KPI sparkline data lives in `public.get_overview_metric_series(...)`, not in ad hoc app-side bucketing.
- KPI bucketing must use the business-owned timezone from `public.businesses.timezone` so all viewers see the same hourly/day boundaries.
- Future dashboard buckets must come back as `null`, not zero. Zero means a completed period with no activity; `null` means the period has not happened yet.
- Keep ownership checks inside reporting RPCs even when the current caller is a trusted web server path. Do not rely on app-side filtering alone for business analytics access.

## Supabase Client Rules

- Web server/client helpers and mobile app client should remain the primary app-level access points.
- Backend Edge Functions should use the established backend helper pattern instead of inventing parallel client setup.

## Integrations

- Business API keys and webhooks are backend-facing contracts; treat their behavior as stable surface area.
- Webhook and push flows should be defensive and observable.

## Do

- centralize backend invariants
- keep public entrypoints thin
- preserve RLS/security assumptions
- verify schema and backend changes with targeted checks plus broader typecheck/test passes when needed

## Do Not

- push core reward or collection invariants into UI-only logic
- bypass shared backend processing paths without a strong reason
- weaken replay protection, rate limiting, or authentication gates casually
