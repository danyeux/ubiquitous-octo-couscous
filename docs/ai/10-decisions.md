# Decisions

## Purpose

Record durable technical decisions so future AI sessions do not accidentally undo intentional structure.

## When To Read

- Read before “simplifying” architecture, dependency strategy, shared exports, or backend flow ownership.

## Primary Source Files

- `AGENTS.md`
- `docs/ai/02-stack.md`
- `docs/ai/03-architecture.md`
- `apps/mobile/package.json`
- `packages/shared/src/index.ts`

## Update This Doc If You Change

- a repo-wide architectural choice
- a dependency strategy
- shared package boundary rules
- ownership of business logic between app, Edge Functions, and SQL

## Decision 001: Use A Root `AGENTS.md` With Modular AI Docs

- Status: active
- Why: OpenCode reads `AGENTS.md` automatically, but one huge file does not scale well.
- Decision: keep `AGENTS.md` as the routing layer and store detailed project knowledge in `docs/ai/*.md`.

## Decision 002: Always Read Product And Stack First

- Status: active
- Why: most tasks fail first from domain or runtime misunderstanding.
- Decision: every non-trivial task starts with `docs/ai/01-product.md` and `docs/ai/02-stack.md`, then task-specific docs are lazy-loaded.

## Decision 003: `@bonuscard/shared` Top-Level Exports Must Stay Cross-Platform Safe

- Status: active
- Why: both web and mobile import the top-level shared package.
- Decision: do not expose Node-only utilities through the public shared barrel.

## Decision 004: Core Loyalty Invariants Live In The Backend

- Status: active
- Why: collection updates, reward issuance, and merge behavior must be consistent and atomic.
- Decision: keep critical loyalty invariants in SQL/RPC and backend processing paths rather than frontend-only logic.

## Decision 005: Public Collection Entry Points Stay Thin

- Status: active
- Why: QR/NFC entrypoints need strong validation but should not duplicate the entire business-logic stack.
- Decision: public entrypoints validate/authenticate/rate-limit, then hand off to the shared event-processing path.

## Decision 006: Mobile Dependency Upgrades Follow Expo-Compatible Alignment

- Status: active
- Why: React Native, Expo Router, Reanimated, HeroUI Native, and related packages are tightly version-coupled.
- Decision: mobile dependency upgrades should follow Expo-compatible alignment, not arbitrary latest-version upgrades.

## Decision 007: Active Product Scope Is The Workspace, Not Every Repo Directory

- Status: active
- Why: the repo contains additional directories that are not part of the active shipped workspace.
- Decision: optimize decisions around `apps/web`, `apps/mobile`, `packages/shared`, `packages/api-client`, and `packages/supabase` unless a task explicitly targets something else.

## Decision 008: Activity History Uses One Shared UI Table And One Shared RPC

- Status: active
- Why: dashboard recent activity and `/dashboard/activity` kept drifting when they used different table implementations and different data access paths.
- Decision: both views render through the shared activity table component and both read from `get_paginated_activity(...)`, with dashboard only limiting the record count and the full page keeping filters/pagination.

## Decision 009: Extend HeroUI With Local Wrappers, Not DOM-Breaking Trigger Hacks

- Status: active
- Why: adding app-specific behavior like a clearable select is useful, but nesting extra buttons inside HeroUI trigger buttons causes invalid DOM and hydration issues.
- Decision: when HeroUI needs app-level API extensions, prefer small local wrapper components (for example `apps/web/src/components/ui/select.tsx`) that preserve HeroUI composition and valid DOM.

## Decision 010: Activity Search Is Live, Debounced, And Indexed

- Status: active
- Why: `/dashboard/activity` is a paginated server-driven history page, so client-only filtering would be wrong, but naive per-keystroke navigation would feel laggy and not scale.
- Decision: keep customer-name search server-side in `get_paginated_activity(...)`, sync it through URL param `q`, debounce client updates, use `router.replace(...)` for live updates, and back the SQL filter with a trigram index on `public.profiles.full_name`.

## Decision 011: Cross-Identity Bonus Dedup Lives At Merge Time

- Status: active
- Why: `process_collection_event` sees at most one identity per call (authed collect has customer_id, anon collect has device_id). It cannot enforce "once per person per business" across a sign-out/anon/sign-in cycle on its own. A prior preemptive device-claim insert tried to patch this defensively but produced stray claim rows and hid the real rule.
- Decision: the collection path writes a `business_modifier_claims` row only when a bonus is actually granted. `merge_trusted_device_cards` is the single source of truth for cross-identity dedup: it compensates duplicate `first_visit_double` bonuses (subtract 1 stamp from the transferred total, decrement the anon event's `value` by 1 in the same UPDATE that writes the metadata flags so `loyalty_events.value` agrees with the card balance at every downstream reader, expire one anon-side reward if the subtraction crosses a threshold backwards) and cleans up device-scoped claims for the trusted device. Migration `20260423120000_compensate_event_value_on_merge.sql` added the `value` decrement plus an idempotent backfill (guard: `metadata.value_adjusted_at_merge`) for events already compensated under the prior body. Integration test `compensates first_visit_double on repeat sign-out → anon → sign-in cycles` pins this behavior including the `value === 1` projection through `get_paginated_activity`.

## Decision 012: Single Baseline Migration Replaces 36 Historical Migrations

- Status: active
- Date: 2026-04-20
- Why: 36 local migrations had drifted from production (10 had mismatched timestamps vs applied versions, 2 local-only were never applied, 1 applied migration had no local file). No real customer data existed yet (`customer_cards=0`, `rewards=0`, `nfc_tags=0`), so this was the right moment to squash before real users arrive. Free-tier project, no local `supabase` CLI — generation ran entirely through the Supabase MCP via PostgreSQL catalog queries (`pg_get_functiondef`, `pg_get_indexdef`, `pg_get_triggerdef`, `pg_get_constraintdef`, `pg_get_expr`, `pg_get_partkeydef`) plus hand-assembled `CREATE TABLE`.
- Decision: `packages/supabase/migrations/00000000000000_baseline.sql` is now the single source of truth for the schema. The 36 pre-squash files live in `packages/supabase/migrations_archive/` as a rollback safety net. Production was fully wiped (`DROP SCHEMA public CASCADE`), the baseline applied via `apply_migration`, and the seed replayed. Verified via transactional dry-run before real apply: tables=52, policies=146, functions=30, indexes=207, triggers=12, matviews=1, constraints=125.
- Side-effect fixes bundled into the baseline:
  - `pg_trgm` extension moved from `public` to `extensions` schema (silences the `extension_in_public` advisor warning); `profiles_full_name_trgm_idx` updated to reference `extensions.gin_trgm_ops`.
  - The 31 `pg_trgm` C-functions that had been created in `public` (side-effect of the original `CREATE EXTENSION pg_trgm WITH SCHEMA public`) are no longer in `public` — hence `functions` dropped from 61 to 30.
  - The 3 `loyalty_events` partitioned indexes are now `CREATE INDEX ... ON public.loyalty_events` (not `ON ONLY`), so they auto-propagate to all 37 partitions.
- How to re-squash in the future: run the same catalog-extraction approach. Archive the current baseline into `migrations_archive/` and generate a new one. Don't try to edit the live baseline file — it's the canonical DDL snapshot, not a migration you append to.
- Guardrail: `migrations_archive/` is kept in git indefinitely until a subsequent stable milestone. Do not `.gitignore` or delete it without an explicit decision.

## Decision 013: Partition Pre-Allocation Scope Narrowed To Current Year

- Status: active
- Date: 2026-04-20
- Why: The pre-squash baseline eagerly pre-allocated 36 monthly partitions for `loyalty_events` spanning `2024-01` through `2026-12`. The project launched in 2026, so 24 of those (all 2024 and 2025 months) were guaranteed-empty catalog noise cluttering `list_tables`, the Supabase Studio table list, and every partition-iterating DO block / policy-application call.
- Decision: The baseline now only pre-allocates the 12 months of the current year (`2026-01` through `2026-12`) plus `loyalty_events_default` as the catch-all. Past partitions were dropped from production (`DROP TABLE public.loyalty_events_YYYY_MM`) and removed from `00000000000000_baseline.sql`. Future partitions are the responsibility of `public.create_loyalty_events_partition()` — schedule it via pg_cron or a scheduled Edge Function so the partition buffer extends ~3 months ahead of the current date without manual intervention.
- Post-cleanup counts (production + baseline replay): 28 tables (down from 52), 111 indexes (down from 207), 74 policies (down from 146). Schema surface area nearly halved, behavior identical for all valid dates from 2026 onward.
- Also: all mock/seed data was deleted from production on the same day (`DELETE FROM auth.users` cascaded through the FK graph; `TRUNCATE` for `loyalty_events`, `rate_limit_counters`, `used_qr_tokens`). Production now starts from a truly empty state. `seed.sql` remains for local development only.

## Decision 014: Explore Is City-Scoped And Location-Backed

- Status: active
- Date: 2026-04-30
- Why: Businesses can have multiple physical places in the same or different cities, but customers should still see one loyalty card/business instead of duplicate cards per branch. Explore also needs to scale to map/list discovery without fetching every business globally.
- Decision: keep `businesses` as the merchant/account and add `business_locations` for customer-visitable branches. Locations use status (`draft`, `published`, `paused`, `archived`) instead of a public/private toggle. There is no primary location; list cards summarize selected-city locations or use deterministic nearest/alphabetical selection. Mobile Explore always requires one selected city and the filter cannot be cleared. Public Explore data is served through city-scoped RPCs, and a business is visible only when it has an active program and a published map-ready location in that city.
- Future: POS/location-level analytics require adding nullable `loyalty_events.location_id` and wiring QR/NFC/POS/manual attribution. Until then, loyalty programs and customer cards remain business-wide.

## Decision 015: Web Splits Across Three Subdomains, Auth Gate Lives In The Proxy

- Status: active
- Date: 2026-04-30
- Why: Two problems converged. (1) The business-owner gate lived only in `(dashboard)/layout.tsx`, so businessless users (mobile-app accounts that signed into the web) could 404 on inner paths instead of being routed to `/onboarding`. (2) Mixing the marketing landing page, dashboard, and admin panel on one origin makes per-host CSP impossible and keeps blast radius for an admin compromise as wide as the marketing surface.
- Decision: `apps/web/src/proxy.ts` is the single funnel that enforces both **host policy** and **auth tier** for every page request, using the matrix in `apps/web/src/lib/route-policy.ts`:
  - root host (`bonuscard.cz`, `lvh.me`, `localhost`) — marketing `/` + customer-facing `/s` only.
  - app host (`app.bonuscard.cz`, `app.lvh.me`) — `/login`, `/register`, `/onboarding`, `/logout`, `/dashboard/*`, `/billing`, `/settings`.
  - admin host (`admin.bonuscard.cz`, `admin.lvh.me`) — `/admin/*`, with stricter CSP (no `'unsafe-inline'` in `script-src`).
  Wrong-host requests are 308-redirected. Authed-but-businessless users are bounced to `/onboarding` from any business-owner-tier path including non-existent ones (the bug fix). `/onboarding` and `/logout` are the only two legal destinations for the half-state.
- Local dev uses the `lvh.me` family rather than `localhost` because browsers refuse `Domain=.localhost` cookies — `lvh.me` is a public DNS shortcut that resolves `*.lvh.me` to `127.0.0.1`, so cross-subdomain auth works without `/etc/hosts` edits. Plain `localhost:3000` still serves the marketing page; any auth path 308-redirects to `app.lvh.me:3000`.
- Cookie domain is set in `apps/web/src/lib/supabase/{session,server,client}.ts` via `cookieDomainFor()` from `apps/web/src/lib/host.ts` — `.bonuscard.cz` in prod, `.lvh.me` in dev, undefined for plain `localhost`.
- `(dashboard)/layout.tsx`'s `requireOnboardedBusiness()` call is kept as defence-in-depth (its return type provides the typed business object); a `console.warn` fires if its redirect ever runs, signalling proxy regression.
- Stamp URL stays on root: `apps/web/src/app/api/qr-token/route.ts` reads `NEXT_PUBLIC_STAMP_URL` (renamed from `NEXT_PUBLIC_APP_URL`) — physical QR codes encode `<root>/s?...`, so `/s` cannot move.
- TODO when scale demands it: promote the per-request `get_auth_context()` RPC to a JWT claim (`raw_app_meta_data.{has_business,onboarded,has_published_location}`) maintained by triggers on `businesses` and `business_locations`. The current single-round-trip RPC is sub-millisecond and only fires on `onboarded-business` routes; threshold is "p95 proxy latency > 50ms or DAU > 10k."

## Decision 016: Unified Place-First Onboarding Replaces Split Register/Onboarding

- Status: active
- Date: 2026-05-01
- Why: The previous flow had two surfaces creating businesses — `/register` (embedded business creation alongside signup) and `/onboarding` (recovery surface for the half-state). A signup that failed mid-RPC left an authed-but-businessless user, "register a business" was buried in a `<details>` collapse, and businesses were created from typed-in metadata rather than verified real-world places. None of this scaled to a customer-facing Explore feature that needs trustworthy business locations.
- Decision: Replace both surfaces with a single mandatory **Google-Places-driven onboarding** that gates dashboard access for every authenticated user.
  - **Onboarding completion** is now defined as: `businesses.onboarded_at IS NOT NULL` AND at least one `business_locations` row with `status='published'` and `geo_point IS NOT NULL`. Tracked via the new `get_auth_context()` RPC consumed by `apps/web/src/lib/onboarding-status.ts` and `apps/web/src/lib/auth.ts:requireOnboardedBusiness()`.
  - **Atomic creation** lives in `complete_business_onboarding()` (migration `20260501120000_unified_onboarding.sql`). One RPC creates/updates the business, generates the AES key, inserts the first published location with `geo_point` set, and marks `onboarded_at` — all under a `SELECT ... FOR UPDATE` row lock keyed by `owner_id`. Idempotent on same-place re-submit, errors as `PLACE_ALREADY_CLAIMED` on cross-user re-submit.
  - **Place uniqueness** is platform-wide via partial unique `idx_business_locations_google_place_global ON (google_place_id) WHERE status <> 'archived'`. The old per-business index is dropped — two businesses cannot claim the same Google place.
  - **City matching** is exact after normalization: `resolve_city_for_place()` and `match_city_for_place()` use `unaccent()` over `cities.name + aliases` and evaluate Google `locality`, then `postal_town`, then `administrative_area_level_2`. True unsupported Czech cities return `CITY_UNSUPPORTED`; non-CZ places and lookup failures are separate app errors.
- Why server-proxied (not Places UI Kit, not browser-direct): keeps the API key off the client, lets us bind autocomplete session tokens to `(user_id || token)` upstream (no cross-user billing leaks), and lets `/api/places/photo` stream bytes through us so CSP `connect-src` and `img-src` need no changes. All four routes (`/api/places/{autocomplete,details,photo}`, `/api/onboarding/complete`) rate-limit per user via the existing `check_rate_limit()` Postgres RPC — no Redis dependency.
- Why Google photo only for the MVP (no custom upload at onboarding time): Storage-bucket + RLS infrastructure for owner uploads is net-new and doesn't block onboarding. The Google photo is auto-seeded into the business's logo slot (see Decision 019), and custom upload lives in Settings.
- `register_business` is dropped outright (no shim) because there are no real users yet; if there had been, we'd have replaced its body with a thin wrapper around `complete_business_onboarding`.
- Existing dev businesses with a published location get `onboarded_at` backfilled to `created_at` so they aren't bounced through the new flow on next login.
- Follow-up hardening in `20260501133000_places_city_resolution.sql`: `resolve_city_for_place()` returns structured match metadata for API/UI diagnostics, `match_city_for_place()` remains the uuid-only SQL invariant, `postal_town` is preserved separately from `locality`, and city/country/lookup failures are surfaced as distinct app errors.
- Function grants are tightened in `20260501134500_location_function_privileges.sql`: public Explore/shop read RPCs stay callable by anon/authenticated users, while dashboard/admin location RPCs are authenticated-only.
- Settings location management is hardened in `20260501140000_google_place_location_management.sql`: manual address/city/status/coordinate editing is removed from the UI, additional locations use `/api/business/locations/add-place`, and the server re-fetches Google details before `add_business_google_place_location()` inserts a published map-ready row. `businesses.name` is the single editable mobile Explore card title; multiple locations do not create multiple Explore cards.
- Mobile-only customers who sign into the web see the unified onboarding with a prominent "I don't run a business — sign out" CTA above the place search (not buried in a collapse). They were the most common false-positive on the old recovery surface; this stays the most-visible escape hatch.

## Decision 017: Remote Supabase Is The Active Dev Database

- Status: active
- Date: 2026-05-01
- Why: The app is still pre-launch and unpublished, but current development uses the linked remote Supabase project directly. There is no local Supabase environment running by default.
- Decision: When schema/RPC changes are made, write normal migration files under `packages/supabase/migrations` and apply them to the linked remote Supabase project during the task unless the user explicitly opts into a local stack for that work.
- Operational note: Treat the linked project like dev production: avoid destructive SQL unless explicitly requested, but do not stop at local migration files when the web app depends on the remote DB immediately.

## Decision 018: Unified BonusCard Component And Theme Schema v2

- Status: active
- Date: 2026-05-03
- Why: The stamp/loyalty card was implemented twice — `apps/mobile/components/StampCard.tsx` and `apps/web/.../card-preview.tsx` — and the two had drifted in markup, sizing, and behaviour. The owner-facing editor preview did not match what customers saw on mobile. The card visual the user wanted (3-zone: themed header bar with logo + business name → white body with a row of stamps and a thin connecting line → footer with reward name + status pill or "Claim →" button) needed a clean implementation against new design tokens.
- Decision: Build a single `BonusCard` component with shared, cross-platform-safe logic in `@bonuscard/shared/components/bonus-card` and platform-specific renderers in `apps/web/src/components/bonus-card/BonusCard.tsx` and `apps/mobile/components/bonus-card/BonusCard.tsx`. The web editor renders `<BonusCard mode="demo">` driven by a state constructor (Empty / In progress / Complete + filled-count slider), the dashboard widget renders `<BonusCard mode="real">`, and the mobile cards list and shop detail render the same component.
  - Rendering uses HeroUI design tokens (`var(--surface)`, `var(--accent)`, `var(--radius-lg)`, `var(--border)`) and HeroUI / HeroUI Native `<Button>` for the Claim CTA. CR80 aspect (1.588:1) is enforced on every surface, with 280–480 px width clamps.
  - Card body always renders light regardless of OS/app dark mode — cards are conceptually physical objects.
  - `React.memo` on both renderers; `useMemo` on `resolveCardTheme()` and `computeStampLayout()`.
  - Accessibility: web uses `<h3>` for the business name and `aria-label="{n} of {target} stamps collected"` on the stamp row; mobile mirrors the same announcement via `accessibilityLabel` and only adds `accessibilityRole="button"` on the tappable list variant.
  - Initials fallback: when no logo URL is supplied (Phase 1), `getBusinessInitials()` produces a 1–2 char chip on a tinted background derived from the theme primary.
- Theme schema v2: `loyalty_programs.card_theme.theme_mode: 'basic' | 'advanced'` is the source-of-truth flag. Basic mode stores `primary_color` + `secondary_color` and derives every other field via `deriveBasicTheme()`; advanced mode stores granular fields. Both value sets are kept on disk so toggling modes in the editor preserves customizations on the inactive side. Removed cleanly: `accent_color`, `empty_stamp_color`, and the `'rounded'` / `'square'` stamp shape values. New stamp shape enum is `'auto' | 'circle' | 'pill'`. Validation in `packages/shared/src/validation/loyalty-program.ts` is `.strict()`, so legacy field names hard-error.
- One-shot SQL migration `20260503130405_card_theme_v2.sql` normalizes existing `loyalty_programs.card_theme` rows to v2 (mapping legacy names + collapsing `rounded`/`square` to `circle`) and updates `get_visible_stamp_cards()` to surface `business_name`, `business_logo_url`, and `business_avatar_url` so the mobile BonusCard can render its header without a second round-trip per card.
- Cleanup posture: pre-launch, no backwards compatibility. `StampCard.tsx`, `StampGrid.tsx`, and `card-preview.tsx` are deleted. `stamp-icon-map.tsx` is colocated with each platform's BonusCard (`apps/web/src/components/bonus-card/`, `apps/mobile/components/bonus-card/`) and tagged with `// SYNC WITH:` comments.
- Logo data flow is a Phase-1 stub: every consumer passes `business.logo_url ?? business.avatar_url ?? null` and the initials chip catches the null case. Phase 2 (Decision 019) makes `logo_url` the single source of truth and removes the fallback chain.

## Decision 019: Single Business-Logo Column With Onboarding Auto-Prefill

- Status: active
- Date: 2026-05-03
- Why: Phase 1 left two columns describing the same thing (`businesses.logo_url` for "user-uploaded" + `businesses.avatar_url` for "Google Place cache"), plus a placeholder `avatar_source` enum and `avatar_google_place_id` field that never gated anything. A two-step render fallback chain (`logo_url ?? avatar_url ?? initials`) shipped on every consumer because the columns could disagree. The user's own framing — "automatically inherit from the first location, then user can customize: upload his own logo or remove it" — argues for one column, one bucket, one render path.
- Decision: Make `businesses.logo_url` the single source of truth for business identity. Drop `avatar_url`, `avatar_cached_at`, `avatar_source`, and `avatar_google_place_id` cleanly (no soft-deprecation). Render contract everywhere — web dashboard, mobile cards list, mobile shop detail, web navbar/sidebar/Settings preview, BonusCard header — collapses to `logo_url ?? initials`. The two-step fallback chain is gone.
- Storage model: two buckets, two purposes, both public-read.
  - `business-photos` (existing, server-only writes via admin client) caches the **per-location Google Place photo** under `places/{place_id}.jpg`. Drives `business_locations.photo_url` for Explore. Untouched by Phase 2.
  - `business-logos` (new, owner-RLS write) holds the **business identity image** under `{business_id}/logo` (no extension; explicit `Content-Type` metadata; `upsert: true`). Single stable key per business → atomic replace, no orphaned files, stable public URL.
- Onboarding auto-prefill: the existing post-RPC photo-cache step in `apps/web/src/app/api/onboarding/complete/route.ts` is extended to seed BOTH destinations from one Google Place fetch. New helper `seedLocationAndBusinessLogo()` in `apps/web/src/lib/places/storage.ts` shares one `Uint8Array` across two parallel uploads. Failure is logged but does not fail onboarding — owner can upload from Settings later, and `apps/web/scripts/backfill-place-photos.mjs` (rewritten) is the retro tool.
- Custom upload: `LogoUploadField` subsection of `BusinessForm` (`apps/web/src/app/(dashboard)/settings/business-form.tsx`). Browser-side `supabase.storage.from('business-logos').upload(...)` gated by the new RLS policies. Replace = re-upload (`upsert: true`); Remove = `storage.remove()` + `businesses.update({ logo_url: null })`. On `update` failure the upload is compensatingly removed so storage and the row never desync. UI feedback uses the existing `<Alert>` pattern — no Toast.Provider scope creep.
- Storage RLS: owner-write policies key the folder UUID against `(SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid()))`. Public read for both buckets. No admin override in Phase 2 (admin can edit `logo_url` directly via DB if needed).
- Web identity surfaces: new shared component `<BusinessAvatar>` (`apps/web/src/components/business-avatar.tsx`) renders the logo with a deterministic-initials fallback via the existing `<PlaceholderAvatar>`. Used by the dashboard navbar account menu, sidebar, and Settings logo preview. There is **no profile avatar** on the web business dashboard — even when multiple users share a business in the future, the rendered identity is the business, not the individual user. Mobile customer profile avatars (`profiles.avatar_url`) remain untouched — they're a separate concept.
- Auth context: `get_auth_context()` returns `business_logo_url`; `AuthBusiness` type includes `logo_url`; `loadUser()` maps it through; `requireOnboardedBusiness()` callers pass it down to the dashboard widget and BonusCard editor preview. `get_visible_stamp_cards()` drops the `business_avatar_url` column added in Phase 1 — single column round-trips to mobile.
- Migration: `20260503182952_business_logo.sql`, applied via Supabase MCP `apply_migration`. Backfills `logo_url ← avatar_url` before dropping the four placeholder columns; creates the bucket; redefines the three RPCs in lockstep. Pre-launch posture — no real users to migrate around.
