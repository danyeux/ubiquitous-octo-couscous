# Known Risks

## Purpose

Capture current warnings, sensitive areas, and historical traps that AI should not rediscover the hard way.

## When To Read

- Read before dependency work, shared-package changes, collection-flow changes, or cross-platform refactors.

## Primary Source Files

- `apps/mobile/package.json`
- `packages/shared/src/index.ts`
- `packages/shared/src/utils/index.ts`
- `packages/supabase/functions/collect-qr/index.ts`
- `packages/supabase/functions/_shared/process-event.ts`

## Update This Doc If You Change

- current warnings
- dependency traps
- cross-platform boundaries
- sensitive operational flows

## Current Warnings

- Mobile install may show a transitive `react-dom` peer warning through Expo Router's optional web-side dependency chain. Current workspace typecheck and tests pass despite that warning.

## Cross-Platform Risk

- `@bonuscard/shared` is consumed by both browser and React Native code.
- Top-level exports must remain environment-neutral.
- Do not re-export Node-only utilities through the public shared barrel.

## Mobile Dependency Risk

- Expo/mobile dependencies must be upgraded as a compatible stack.
- Blind latest-version upgrades can break React Native, Expo Router, Reanimated, or HeroUI Native integration.

## Collection Flow Risk

- QR/NFC collection paths are security-sensitive.
- Changes here can break cryptographic verification, replay protection, rate limiting, authenticated vs anonymous identity resolution, and reward issuance consistency.
- Mobile scanner UI is also sensitive. If sheet close/reset logic or scanner mounting rules drift, the app can accidentally auto-collect or get stuck showing stale success state across reopenings.

## Anonymous Card Risk

- Anonymous-card merge behavior is domain-critical.
- Changes can affect customer progress, reward transfer, and account linking behavior.
- Cross-identity bonus dedup (same person claiming `first_visit_double` once as an account and again as an anon device) is enforced inside `merge_trusted_device_cards` — the collection path cannot see both identities at the same time. If you refactor the merge path, preserve the compensation branch (stamp subtract + anon event `value` decrement + event metadata annotation including `value_adjusted_at_merge` + anon-side reward expire on threshold-back) and the device-claim cleanup, or the loophole returns. The `value` decrement is what keeps the activity table, recent-stamps widget, Overview stats, daily chart, and `business_stats_daily` matview consistent with the card balance — skipping it makes compensated events silently over-count everywhere they're summed. Integration test `compensates first_visit_double on repeat sign-out → anon → sign-in cycles` locks this behavior (including the `value === 1` assertion on the compensated row and its `get_paginated_activity` projection).
- Do not add preemptive cross-identity claim inserts in `process_collection_event`; that turns the merge path into defence-in-depth instead of single source of truth and makes claim-table hygiene harder.

## Built Artifact Risk

- `packages/shared` and `packages/api-client` publish/build from `dist`.
- If you touch their public surfaces, build them instead of trusting source-only checks.

## Activity History Risk

- `loyalty_events` history pages are intentionally RPC-backed because partitioned event tables and direct embedded PostgREST joins have been unreliable here.
- Customer-name search on activity history now depends on the trigram index over `public.profiles.full_name`; dropping or bypassing that path can make live search feel slow at scale.

## Explore Visibility Risk

- Mobile Explore must remain city-scoped; do not add an all-cities fallback when the selected city is missing.
- Businesses without a published, map-ready location in the selected city must stay hidden from Explore even if they have an active loyalty program.
- Multiple locations must not create duplicate business cards or duplicate customer cards. Loyalty programs remain business-wide until POS/location-level attribution is explicitly added.

## Workspace Scope Risk

- `apps/mobile-clip` and `example/` are present but out of the active workspace.
- Avoid using them as the basis for decisions about the active product unless the task explicitly targets them.

## Backlog

- **Supabase advisors sweep.** Re-run `mcp__supabase__get_advisors` and triage. Prioritize **security-class** items (SECURITY DEFINER public-grants audit, RLS-enabled tables without policies, leaked-password protection disabled) before performance items (auth RLS initplan, unused indexes, multiple permissive policies). Last full sweep: 2026-05-01 (deferred during the drift-cleanup pass; report generated but not actioned).
- **`get_auth_context()` → JWT claim promotion.** Threshold recorded in Decision 016 ("p95 proxy latency > 50ms or DAU > 10k"). Until then, the per-request RPC is sub-millisecond and only fires on dashboard-tier routes.
