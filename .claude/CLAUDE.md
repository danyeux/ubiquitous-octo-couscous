# CLAUDE.md

This file provides guidance to Claude Code when working with the BonusCard codebase.

## Architecture

BonusCard is a digital loyalty stamp/points platform. Three layers:

1. **Collection Layer** — How stamps/points arrive. Each method has its own Edge Function that validates the request, then calls the shared `processEvent()` module in-process.
2. **Processing Layer** — `processEvent()` in `packages/supabase/functions/_shared/process-event.ts` (TypeScript module, no HTTP hop). Finds/creates customer card, then calls the atomic `process_collection_event()` DB function which handles row locking, stamp/point increment, and reward threshold checking in a single transaction.
3. **Delivery Layer** — Rewards (auto-granted at stamp target), push notifications, webhooks, statistics.

**Core insight:** All collection methods converge on the same `processEvent()` → `process_collection_event()` pipeline. Adding a new collection method = adding a new Edge Function entry point only.

## Tech Stack

- **Monorepo:** pnpm 9.1.0 workspaces
- **Backend:** Supabase (PostgreSQL 17 + Deno Edge Functions), Supabase JS 2.103, project ID: `rzbnwbfyzjvpswdqupvx`
- **Mobile:** Expo 54 (React Native 0.81), Expo Router 6.0, React 19.1, HeroUI Native 1.0 + Uniwind 1.6, Bottom Sheet (`@gorhom/bottom-sheet` 5.2), `expo-haptics`, `expo-secure-store`
- **Web:** Next.js 16.2 App Router, React 19.2, HeroUI React 3.0 + Tailwind CSS 4, `@supabase/ssr` 0.10 for SSR auth
- **Shared:** @bonuscard/shared (types, Zod 4.3 validation, rules engine, crypto utils)
- **TypeScript:** 6.0 (web/shared), 5.9 (mobile)
- **Testing:** Vitest 4.1 (rules engine + validation schemas have full coverage)
- **i18n:** cs (Czech) + en (English), 90+ web keys, 85+ mobile keys. Web uses custom `useT()` hook (`apps/web/src/lib/i18n.ts`), mobile uses `react-i18next`.
- **Rate Limiting:** PostgreSQL-based (`rate_limit_counters` table + `check_rate_limit()` function). No Redis.
- **Payments:** Stripe (webhook handler scaffolded, payment flow not yet implemented)
- **Web Theme:** Dark/light toggle (sun/moon in dashboard header). Dark default. Stored in localStorage, applied before paint via inline script to prevent flash.

## Package Structure

```
packages/shared        — @bonuscard/shared (types, constants, validation, rules engine, crypto)
packages/api-client    — @bonuscard/api-client (scaffold only — typed client structure, no implementation)
packages/supabase      — baseline migration (squashed 2026-04-20) + ordered follow-ups (pre-squash files in migrations_archive/), seed data, 9 deployed Edge Functions, _shared helpers
apps/web               — Next.js business dashboard + admin panel
apps/mobile            — Expo consumer app (QR scanning, NFC reading, stamp collection)
apps/mobile-clip       — iOS App Clip (minimal scaffold, not implemented)
```

## Build & Dev Commands

```bash
pnpm install                          # Install all dependencies
pnpm dev:web                          # Start Next.js dev server
pnpm dev:mobile                       # Start Expo dev server
pnpm dev:supabase                     # Start local Supabase

pnpm build                            # Build all packages
pnpm build:shared                     # Build @bonuscard/shared only
pnpm lint                             # Lint all packages
pnpm typecheck                        # Type-check all packages
pnpm test                             # Run all tests

pnpm db:migrate                       # Push migrations to Supabase
pnpm db:reset                         # Reset local database
pnpm db:seed                          # Seed database with demo data

pnpm i18n:check                       # Verify translation key consistency
pnpm --filter @bonuscard/shared test  # Run tests for a specific package
```

## Edge Functions (Deployed)

| Function | Auth | Purpose |
|----------|------|---------|
| `collect-qr` | Public (no JWT) | QR stamp collection: HMAC_SHA256 verification, 90s token expiry, single-use DB constraint, rate limit 30/min/business |
| `collect-nfc` | Public (no JWT) | NFC stamp collection: AES-128-CMAC (RFC 4493), atomic counter with replay protection, rate limit 10/min/tag |
| `delete-account` | JWT (verify_jwt) | ID-verified self-deletion of the authenticated account |
| `stripe-webhook` | Stripe signature | Subscription lifecycle (created/updated/deleted) |
| `deliver-webhook` | Internal | Webhook dispatch to business endpoints (scaffold) |
| `push-notification` | Internal | APNs/FCM sending (scaffold) |
| `expire-rewards` | Cron | Scheduled cleanup of expired rewards |
| `transaction-event` | API Key + Rate Limit | POS/external collection via API key authentication |
| `warm-ping` | Public | Health check / keep-alive endpoint |

**Shared helpers** (`_shared/`): `cors.ts`, `supabase-client.ts`, `ntag424.ts` (AES-CMAC + Vault key cache), `hmac-qr.ts` (HMAC + single-use check), `rate-limit-pg.ts` (fail-closed, returns `{ allowed, remaining, resetAt }`), `api-auth.ts`, `stripe-client.ts`, `webhook.ts`, `error-response.ts` (standardized `errorResponse()` + `internalError()` for all edge functions), `push-templates.ts`

## Key Conventions

### Collection Methods
- All methods are "equal citizens" — no hierarchy
- `COLLECTION_METHODS = ['nfc', 'qr', 'pos_api', 'web_widget', 'manual']`
- Currently implemented end-to-end: **NFC** and **QR**. Others defined but no Edge Functions yet.
- `loyalty_events.source`: nfc, qr, pos_api, web_widget, manual, merge

### QR Token Flow
1. Web dashboard calls `GET /api/qr-token?programId=...` → server generates `nonce + timestamp + HMAC_SHA256(aes_key, "qr_" + businessId + nonce + timestamp)`
2. QR displays URL: `bonuscard.cz/s?uid=qr_{businessId}&ctr={nonce}&ts={timestamp}&cmac={hmac}`
3. Mobile scans → calls `collect-qr` Edge Function → verifies HMAC, checks expiry (90s), enforces single-use via `used_qr_tokens` table
4. After stamp, `collect-qr` broadcasts on `qr-stamps:{businessId}` channel → web QR display auto-rotates

### NFC Flow
1. NTAG 424 DNA chip sends URL with `uid`, `counter` (hex), `cmac` (16 hex chars = 8 bytes of AES-CMAC)
2. `collect-nfc` calls `atomic_nfc_counter_update()` (counter must be strictly increasing)
3. Verifies CMAC using business AES key from Supabase Vault (cached 5 min in-memory)
4. Calls `processEvent()` from `_shared/process-event.ts` in-process

### Subscription Tiers (defined in packages/shared, not yet enforced at API level)
- **Free:** 1 program, 1 method, 1 NFC tag, 50 customers, stamps only
- **Starter:** 1 program, 2 methods, 1 NFC tag, 500 customers, stamps+points, 1k API/day
- **Pro:** 5 programs, all methods, 5 NFC tags, unlimited customers, webhooks, unlimited API

### Security
- **NFC:** NTAG 424 DNA AES-128-CMAC (RFC 4493) + monotonic counter, AES keys in Supabase Vault
- **QR:** HMAC_SHA256 with server-side AES key, 90s expiry, single-use via DB unique constraint
- **Shared processor:** `processEvent()` in `_shared/process-event.ts` is invoked as a module by `collect-qr`, `collect-nfc`, and `transaction-event`; there is no HTTP-callable processor surface, which removes the `INTERNAL_FUNCTION_SECRET` header as an attack surface entirely.
- **Rate limiting:** PostgreSQL-based, fail-closed (denies on DB error)
- **Timing-safe comparison:** All CMAC/HMAC checks use constant-time comparison (no length oracle)
- **RLS:** All tables have Row Level Security policies. Partition tables (`loyalty_events_*`) have RLS enabled explicitly (PostgreSQL does not inherit RLS to partitions). `businesses` public policy uses `SECURITY DEFINER` function to avoid recursive RLS with `loyalty_programs`. Admin policies include `auth.uid() IS NOT NULL` guard to skip `is_admin()` evaluation for anonymous requests.
- **Error messages:** All edge function catch blocks use `internalError()` from `_shared/error-response.ts` — logs real error server-side, returns generic `{ error: 'Internal error', code: 'INTERNAL_ERROR' }` to clients. No stack traces or table names leaked.
- **Error taxonomy (collection path):** Edge functions in the scan/collection path emit `{ error, code }` where `code` is a stable machine-readable identifier. The backend taxonomy lives in `packages/supabase/functions/_shared/errors.ts` (`ErrorCode` + `Errors.*` builders — `invalidRequest`, `rateLimited`, `qrExpired`, `qrAlreadyUsed`, `verificationFailed`, `programInactive`, `cardInvalid`). Verification-class failures (HMAC/CMAC mismatch, tag unknown, counter replay) all collapse to `VERIFICATION_FAILED` with identical status, body, and timing — do not reintroduce distinct codes there. The mobile mirror is `apps/mobile/lib/scan-errors.ts` — same `ScanErrorCode` union (plus client-only `NETWORK`, `NFC_NO_TAG`, `NFC_UNRECOGNIZED`), backed by a `Record<ScanErrorCode, ScanErrorInfo>` that forces compile-time exhaustiveness. Both files carry `// SYNC WITH:` comments; drift between them is a type error. This is the pattern to follow for future public edge functions (redemption, transaction-event, etc.).
- **Mobile error leakage:** Mobile auth flow (`hooks/useAuth.ts`, `app/profile.tsx`) uses `mapAuthError()` from `lib/auth-errors.ts` so Supabase internals, stack traces, and JWT fragments are never shown to the user. Scan flow (`ScanBottomSheet`, `NFCReader`, `stamp/confirm`) uses `mapScanError()` from `lib/scan-errors.ts` the same way — all errors surface via HeroUI Native Toast or inline sheet UI with curated `auth.errors.*` / `scan.errors.*` i18n keys. Retries are allowlist-based (only known transient signatures via `lib/network-retry.ts`); rate-limit and lifecycle responses are never retried. Raw errors are `console.error`-logged only under `__DEV__`.

### Data Model
- **Multi-currency:** every monetary value is `(amount, currency_code)`
- **Anonymous stamps:** device UUID based, merged on registration via `reconcile_device_on_auth()` (trusted-device merge), 30-day expiry window. `first_visit_double` bonuses are compensated at merge time to prevent double-claim — the card balance is decremented AND the triggering anon event's `value` is decremented in the same UPDATE, so activity RPCs and the stats matview stay consistent with the card balance.
- **Partitioning:** `loyalty_events` partitioned by month (2024-01 through 2026-12 + default). `create_loyalty_events_partition()` auto-creates future partitions with RLS enabled. Realtime uses Broadcast (not `postgres_changes`) to avoid partition/RLS issues.
- **Atomic operations:** `process_collection_event()` uses `SELECT FOR UPDATE` row locking — no double stamps or missed rewards

### i18n
- Primary locale: Czech (cs), secondary: English (en)
- CI fails on missing translation keys (`pnpm i18n:check`)
- Backend sends translation keys, not translated strings

## Database Schema (Key Tables)

- `profiles` — user accounts (references auth.users, auto-created by trigger). `role` constrained to `'user' | 'admin'`. Business-owner status is derived from `businesses` row existence, never stored.
- `businesses` — business entities with subscription tier, `owner_id` (UNIQUE — one business per user). `complete_business_onboarding()` serializes onboarding under a `SELECT ... FOR UPDATE` lock keyed by `owner_id`; cross-user collision returns `PLACE_ALREADY_CLAIMED`. `onboarded_at` flips the auth gate from onboarding to dashboard. **`logo_url`** is the single source of truth for the business identity image (BonusCard header, web navbar/sidebar, Settings preview); auto-seeded from the Google Place photo at onboarding, customizable from Settings, `null` → deterministic-initials fallback. Decision 019 dropped the four pre-Phase-2 placeholder columns (`avatar_url`, `avatar_cached_at`, `avatar_source`, `avatar_google_place_id`).
- `loyalty_programs` — programs with `collection_methods TEXT[]`, program_type (stamps/points), and `modifiers JSONB` (stamp bonus rules: first_visit_double, streak_bonus, lucky_double)
- `customer_cards` — customer enrollment (supports anonymous via device_id, `chk_stamps_non_negative` / `chk_points_non_negative` constraints)
- `loyalty_events` — partitioned monthly, tracks all events with source
- `rewards` — earned rewards with status tracking, reward_code, 30-day expiry
- `nfc_tags` — NFC tag registry with counter tracking, links to business + program
- `used_qr_tokens` — single-use QR enforcement (unique constraint on token + business_id)
- `rate_limit_counters` — sliding window rate limiting with self-cleanup
- `business_api_keys` — hashed API keys with scopes (scaffold, validation not wired)
- `business_webhooks` — webhook endpoint registrations (scaffold)
- `business_stats_daily` — materialized view for dashboard stats

## Database Functions (Key)

- `process_collection_event(p_program_id, p_card_id, p_event_type, p_source, p_value, p_metadata, p_customer_id, p_device_id)` — atomic stamp/point update + threshold-delta reward issuance + modifier evaluation (first_visit_double, streak_bonus, lucky_double with stacking rules). Service-role only.
- `reconcile_device_on_auth(p_device_id)` — canonical merge-on-auth RPC. Validates trusted device, then calls `merge_trusted_device_cards` which rebinds events/rewards and compensates duplicate `first_visit_double` bonuses at the (business, customer) level.
- `redeem_reward(p_reward_id)` — auth-required redemption: verifies card ownership, locks reward+card, subtracts one `stamp_target`, writes `redeem` event.
- `get_visible_stamp_cards(p_device_id)` — narrow RPC for mobile stamp-card reads (anon via device_id, auth via `auth.uid()`). Hides reward identifiers from anon callers.
- `atomic_nfc_counter_update(p_tag_uid, p_new_counter)` — replay-safe NFC counter increment
- `check_rate_limit(p_key, p_max_requests, p_window_seconds)` — sliding window rate limiter with stale row cleanup
- `get_business_aes_key(p_business_id)` — retrieves decrypted AES key from Vault (SECURITY DEFINER)
- `business_has_active_program(p_business_id)` — SECURITY DEFINER helper for RLS (breaks recursive policy cycle)
- `create_loyalty_events_partition()` — auto-creates future monthly partitions with RLS enabled (`SET search_path = ''`)
- `complete_business_onboarding(p_business_name, p_slug, p_country, p_currency, p_timezone, p_google_place_id, ..., p_lat, p_lng)` — auth-required SECURITY DEFINER. Atomic create-or-update of `businesses` + first published `business_locations` row + AES key generation under a `SELECT ... FOR UPDATE` lock keyed by `owner_id`. Idempotent on same-place re-submit, errors as `PLACE_ALREADY_CLAIMED` on cross-user collision. Marks `businesses.onboarded_at`. Does NOT touch `profiles.role` or `businesses.logo_url` — the post-RPC step in `apps/web/src/app/api/onboarding/complete/route.ts` calls `seedLocationAndBusinessLogo()` to fetch the Google photo once and write it to both Storage destinations. Source: migration `20260501163826_unified_onboarding`, re-defined in `20260503182952_business_logo`.
- `get_auth_context()` — returns `{ has_business, onboarded, has_published_location, business_id }` for `auth.uid()`. Consumed by `apps/web/src/proxy.ts` and `requireOnboardedBusiness()`.
- `get_paginated_activity(p_business_id, p_limit, p_offset, p_type, p_visit, p_source, p_since, p_search)` — single source of truth for activity event lists. Shared by the dashboard recent-stamps widget and the full activity history page.
- `get_public_business_locations(p_business_id, p_city_id default null)` — anon/auth callable, public Explore.
- `get_business_locations_admin(p_business_id)` / `upsert_business_location(...)` — auth-only, dashboard.
- `business_has_published_location(p_business_id, p_city_id default null)` — SECURITY DEFINER helper used by Explore RLS.

## Web App Routes

- `(auth)/login`, `(auth)/register` — Email/password auth. Login honors `?redirect=<path>` set by the proxy when an unauthenticated user is bounced from a protected route.
- `(auth)/onboarding` — **Mandatory** unified place-first onboarding (Decision 016). Gates dashboard access for every authed user until `businesses.onboarded_at IS NOT NULL` AND at least one `business_locations` row with `status='published'` and `geo_point IS NOT NULL`. Google-Places-driven autocomplete + selected-place card; "I don't run a business — sign out" CTA appears prominently above the place search for mobile-only customers who landed here. Submission calls `POST /api/onboarding/complete` → `complete_business_onboarding()` RPC, then auto-seeds the business logo from the Google Place photo into the `business-logos` Storage bucket via `seedLocationAndBusinessLogo()` (Decision 019). Owner can replace or remove the logo from Settings → BusinessForm → `<LogoUploadField>` afterwards.
- `(auth)/logout` — Idempotent sign-out (both GET + POST). Redirects to `/`.
- `(dashboard)/overview` — Hub dashboard: metric cards (with "Details" drill-down links), program widget (with "Edit" link), activity grid, recent stamps
- `(dashboard)/overview/program` — Single program page (edit if exists, create if not). Back button to overview. Card theme is schema v2 (`theme_mode: 'basic' | 'advanced'`, see Decision 018): basic mode picks `primary_color` + `secondary_color`; advanced mode exposes `filled_stamp_color`, `filled_stamp_bg`, `empty_stamp_bg`, `card_bg_color`, `complete_border_color`. Both value sets are stored independently so the toggle preserves customizations. 30 curated colors + HSL-constrained custom picker, 51 Phosphor icons in 6 categories with search, stamp shape `'auto' | 'circle' | 'pill'`. The editor preview is the same `<BonusCard mode="demo">` the customer-facing surfaces render, driven by a state constructor (Empty / In progress / Complete) + filled-count slider. Delete is type-to-confirm with CASCADE warning. Stamp modifiers (first_visit_double, streak_bonus, lucky_double) in separate card.
- `(dashboard)/overview/program/qr` — QR code display with real-time rotation
- `(dashboard)/overview/program/nfc` — NFC tag management (coming soon)
- `(dashboard)/overview/program/methods` — Collection methods overview
- `(dashboard)/overview/activity` — Full activity table with 3 filter rows (Action: First Visit/Return Visit/Redemption, Method: NFC/QR/POS/Manual, Date Range: Today/Week/Month/All). Query params: `?action=first_visit&source=nfc&range=week&page=1`. Back button to overview. Metric cards deep-link here with pre-applied filters.
- `(dashboard)/billing` — Stripe subscription (scaffold)
- `(dashboard)/settings` — Business + profile settings
- Sidebar: 3 items only (Overview, Settings, Billing). Program and Activity are accessed from within Overview as sub-pages.
- `admin/` — Admin panel (user/business listing). Gated by `requireAdmin()` in `admin/layout.tsx`.
- `api/qr-token` — Server-side QR token generation (HMAC signed)
- `api/stripe` — Stripe webhook receiver
- `/s` — Universal stamp URL handler (web fallback for NFC/QR)

### Web Auth Gating

- **`src/proxy.ts`** (Next.js 16 proxy, formerly `middleware.ts`) — deny-by-default: only `['/', '/login', '/register', '/s']` are public; anything else needs a session. Also sets CSP/HSTS/frame-ancestors security headers. Excludes `/api/*` from the matcher — API routes self-guard via `getUser()`.
- **`requireOnboardedBusiness()`** in `src/lib/auth.ts` — used by `(dashboard)/layout.tsx`. Calls `get_auth_context()` and redirects authed-but-businessless or pre-onboarding users to `/onboarding`. Returns a non-null `business` field at the type level (no `?? 'My Business'` fallbacks anywhere in the dashboard tree).
- **`profiles.role`** is `'user' | 'admin'` only (CHECK constraint enforces). Business-owner status is **derived** from `EXISTS (SELECT 1 FROM businesses WHERE owner_id = id)` — never store it as a role flag. Same email can be both a business owner (web dashboard access) and a customer (mobile app stamps) — single identity, additive capability.

## Mobile App Structure

- `(auth)/` — Login, Register
- `(tabs)/explore` — Shop discovery, `(tabs)/stamps` — My Cards
- `card/[id]` — Card detail, `reward/[id]` — Reward detail, `shop/[id]` — Shop detail
- `ScanBottomSheet` — QR/NFC scanning modal (global via `ScanProvider` context in root layout, QR default). Success shows applied modifiers.
- `lib/scan-context.tsx` — `ScanProvider` + `useScan()` hook for opening scan sheet from any screen
- `QRScanner` — expo-camera barcode detection
- `NFCReader` — react-native-nfc-manager
- Hooks: `useAuth` (auth + merge + retry + pending-merge replay on auth state change), `useStampCollection` (QR parsing + collection), `useStamps`, `useRewards`, `useNFC`
- Offline: `lib/local-stamps.ts` + `lib/offline-queue.ts` (AsyncStorage-based)
- Auth resilience: `lib/network-retry.ts` (allowlist-based transient retry with exponential backoff), `lib/auth-errors.ts` (maps any thrown error → `{ key, retriable }`; never returns raw text), `lib/pending-merge.ts` (AsyncStorage flag so `reconcile_device_on_auth` self-heals on next `SIGNED_IN` / `TOKEN_REFRESHED`)
- Error surface: HeroUI Native Toast (`useToast` from `heroui-native/toast`, provider at `app/_layout.tsx`). Auth form disables inputs + button during submission and dismisses the keyboard; success/failure both routed through Toast. Never render `err.message` directly — always via `mapAuthError()`.

## What's Not Yet Implemented

- Stripe payment flow (checkout session → subscription activation)
- Tier limit enforcement on API endpoints
- API key validation in Edge Functions (api-auth.ts helper exists, only wired in transaction-event)
- Webhook delivery + signing (helper exists, endpoint scaffold)
- Push notifications (APNS/FCM stubs in push-notification function, templates in push-templates.ts)
- Rules engine integration in Edge Functions (engine exists in @bonuscard/shared but not called from edge functions)
- Web Widget, Manual collection Edge Functions (POS API exists as transaction-event)
- iOS App Clip (scaffold only)
- Advanced program settings (terms) — card theme v2 (basic/advanced mode toggle, 30 curated colors, 51 icons, `auto/circle/pill` stamp shape, complete-border color), edit/delete, and stamp modifiers are implemented
- Customer segmentation
- Leaked password protection (Supabase Auth setting, not enabled)

## Known Pre-existing Type Errors

- `apps/web`: missing `stripe` module types in `api/stripe/route.ts`, HeroUI Key type in `theme-switcher.tsx`
- `apps/mobile`: Supabase `.select()` return type inference issues in `useStamps.ts`/`useRewards.ts`, HeroUI Avatar `alt` prop missing in `_layout.tsx`/`profile.tsx`, i18next interpolation type in `ScanBottomSheet.tsx`
