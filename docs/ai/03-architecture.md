# Architecture

## Purpose

Describe how the active apps, packages, and backend systems fit together at runtime.

## When To Read

- Read when changing system boundaries, auth/session flow, QR/NFC flows, shared package boundaries, or backend processing paths.

## Primary Source Files

- `apps/web/src/lib/supabase/client.ts`
- `apps/web/src/lib/supabase/server.ts`
- `apps/mobile/lib/supabase.ts`
- `apps/mobile/lib/offline-queue.ts`
- `packages/shared/src/index.ts`
- `packages/supabase/functions/collect-qr/index.ts`
- `packages/supabase/functions/_shared/process-event.ts`

## Update This Doc If You Change

- app/package responsibilities
- auth/session flow
- event-processing flow
- where business logic lives
- shared package boundaries

## System Overview

- `apps/web` is the business-facing dashboard.
- `apps/mobile` is the operational/customer-facing mobile client.
- `packages/shared` is the contract layer shared across apps.
- `packages/api-client` is a typed HTTP client package.
- `packages/supabase` contains migrations, backend helpers, and Edge Functions.

At a high level: web and mobile both depend on `@bonuscard/shared`, both talk to Supabase, and collection flows converge into a shared backend processing path backed by SQL functions and Edge Functions.

## App Boundaries

### Web

Responsibilities:

- business auth/session-based dashboard access
- business/program/settings/customer/activity management
- business location setup and Explore visibility readiness
- QR display and business-side operational views

Supabase access patterns:

- browser client via `apps/web/src/lib/supabase/client.ts`
- server client via `apps/web/src/lib/supabase/server.ts`

### Mobile

Responsibilities:

- customer/operator auth and session persistence
- scan and collection flows
- progress card and reward interfaces
- city-scoped business discovery through Explore RPCs
- offline queueing for pending mobile events

Supabase access pattern:

- app-level mobile client via `apps/mobile/lib/supabase.ts`

### Shared

Responsibilities:

- shared types
- shared validation schemas
- shared constants/enums
- cross-platform-safe utility exports

Important boundary:

- top-level `@bonuscard/shared` exports must remain safe for both browser and React Native bundlers

### Supabase

Responsibilities:

- auth, storage, and persistence
- RLS-based data security
- SQL functions/RPCs for business invariants
- Edge Functions for public entrypoints, orchestration, and integration workflows

### Storage Buckets

Two purpose-specific public-read buckets — both served via CDN, no signed URLs:

- **`business-photos`** — caches the per-location Google Place photo (`places/{place_id}.jpg`). Server-only writes via the admin client (`cacheGooglePlacePhoto()` in `apps/web/src/lib/places/storage.ts`); no RLS write policy. Drives `business_locations.photo_url` for the mobile Explore feed.
- **`business-logos`** — holds the **business identity image** (`{business_id}/logo`, no extension; explicit `Content-Type` metadata; `upsert: true`). Owner-RLS write policies key the folder UUID against `(SELECT id FROM public.businesses WHERE owner_id = (SELECT auth.uid()))`. Auto-seeded at onboarding from the Google Place photo via `seedBusinessLogoFromPlace()` (single Google fetch reused across both buckets). Replaceable / removable from Settings → BusinessForm via the `LogoUploadField` browser-side upload. See Decision 019.

## Auth And Session Flow

### Web

1. Next.js server components create a cookie-bound Supabase server client.
2. Client components use a browser client for interactive writes.
3. Server-side and browser-side auth both rely on the shared Supabase project.

### Mobile

1. The mobile app creates one Supabase client.
2. Auth session is stored in AsyncStorage.
3. Mobile calls Supabase directly for auth, data, RPCs, and function invocations.

### Web vs Mobile Identity Boundary

Both apps share a **single Supabase Auth pool** — one identity per email — but the audiences are disjoint at the route layer:

- `auth.users` + `profiles` = "this person exists in the system" (shared by both apps).
- `businesses.owner_id` = "this person also owns a merchant" — the implicit dashboard role. Derived, not stored.
- A logged-in user without a `businesses` row is treated as a customer; the same user with a `businesses` row gets dashboard access. Same email can be both — a business owner can also collect stamps as a customer on the mobile app with no extra account.

Web enforces the boundary in `apps/web/src/proxy.ts` (Next.js 16 proxy, renamed from `middleware.ts`). The proxy is the single funnel for all page requests and runs **two** policies in one pass:

1. **Host policy.** Each path is owned by exactly one subdomain (`apps/web/src/lib/route-policy.ts`):
   - `root` (marketing): `/`, `/s`
   - `app` (dashboard surface): `/login`, `/register`, `/onboarding`, `/logout`, `/dashboard/*`, `/billing`, `/settings`
   - `admin` (admin panel): `/admin`, `/admin/*`
   Wrong-host requests are 308-redirected to the correct subdomain. Host equivalents per environment are computed by `apps/web/src/lib/host.ts` (`localhost <-> lvh.me <-> bonuscard.cz`).
2. **Auth policy.** Each path declares its tier:
   - `public` — let through, but redirect already-authed users away from `/login` and `/register`.
   - `authed` — `/onboarding`, `/logout`. Require any session; do NOT enforce business ownership (these are the only legal destinations for an authed-but-businessless user).
   - `onboarded-business` — every other dashboard path. Require session AND completed onboarding. **Onboarding completion** = `businesses.onboarded_at IS NOT NULL` AND at least one `business_locations` row with `status='published'` and `geo_point IS NOT NULL`. The check is one `get_auth_context()` RPC round-trip via `apps/web/src/lib/onboarding-status.ts` (single round-trip — profile + business + onboarding flags). Un-onboarded users (mobile-only customers, brand-new signups, businesses without a published location) are bounced to `/onboarding`.
   - `admin` — `/admin/*`. Auth-only at the proxy level; admin role check (`is_admin()` via `requireAdmin()`) lives in `apps/web/src/app/admin/layout.tsx` because it needs an extra DB read.

Per-host security headers come from `apps/web/src/lib/security-headers.ts`. The admin host gets a stricter CSP (no `unsafe-inline` in `script-src`) than marketing/dashboard.

`(dashboard)/layout.tsx` still calls `requireOnboardedBusiness()` from `apps/web/src/lib/auth.ts` — but only for its typed `AuthBusinessUser` return value (lets dashboard pages access `user.business.timezone` without `?? 'UTC'` fallbacks). Its redirect path is defence-in-depth; if the proxy regresses, it logs `[auth] requireOnboardedBusiness reached without completed onboarding` as a regression canary.

`/onboarding` is the unified place-first onboarding flow for every authenticated user without a complete business+location. The user searches Google Places (server-proxied through `/api/places/{autocomplete,details,photo}`), picks a real-world place, optionally edits the prefilled business name, and clicks Continue. `/api/places/details` resolves the selected place against the seeded `cities` table via `resolve_city_for_place()` and returns a structured city status (`supported`, `country_unsupported`, or `city_unsupported`) so UI errors stay specific. `/api/onboarding/complete` re-fetches Place Details server-side, validates the city again via `match_city_for_place()`, and runs the atomic `complete_business_onboarding()` RPC which creates the business, generates its AES key, inserts the first location with `status='published'` and `geo_point` set, and marks `onboarded_at`. A prominent "I don't run a business — sign out" link sits above the search for mobile-only customers who land here by mistake.

The browser never talks to Google directly. All four routes hold the API key server-side, rate-limit per user via the existing `check_rate_limit()` Postgres RPC, and bind autocomplete session tokens to `(user_id || token)` to prevent cross-user billing leaks. `/api/places/photo` streams bytes through the server (no CDN URL leak; CSP `connect-src` stays unchanged). See `apps/web/src/lib/places/` and `apps/web/src/components/place-picker/`.

### Cross-subdomain cookies

Supabase Auth cookies are domain-scoped (`.bonuscard.cz` in prod, `.lvh.me` in dev) so all three subdomains share the session. The marketing layout reads the session this way to render an authenticated chip with a "Dashboard" link.

Plain `localhost` cannot share cookies across subdomains (browsers refuse `Domain=.localhost`), so dev requires the `lvh.me` family. `lvh.me` is a public DNS shortcut that resolves `*.lvh.me` to `127.0.0.1` - no `/etc/hosts` edits needed. Plain `localhost:3000` still works for the marketing page only; any path requiring auth is 308-redirected to the corresponding `app.lvh.me:3000` URL.

Cookie domain is configured in three files:
- `apps/web/src/lib/supabase/session.ts` (proxy session refresh)
- `apps/web/src/lib/supabase/server.ts` (server components)
- `apps/web/src/lib/supabase/client.ts` (browser client)

All three import `cookieDomainFor()` from `apps/web/src/lib/host.ts`.

### Stamp URL stays on the root host

Physical QR codes printed in shops encode `<root>/s?uid=qr_<bid>&...`. After the subdomain split, `/s` keeps living on the root domain — `apps/web/src/app/api/qr-token/route.ts` builds the stamp URL from `NEXT_PUBLIC_STAMP_URL` (defaults to `https://bonuscard.cz`). The variable name was renamed from `NEXT_PUBLIC_APP_URL` because the QR-encoded host is the customer-facing root, not the dashboard subdomain.

Mobile is unchanged at the auth layer. Any signed-in user is served as a customer. The mobile delete-account UI uses `hasOwnedBusiness(userId)` (`apps/mobile/lib/account-deletion.ts`) — a direct query against `businesses` rather than reading `profiles.role` — so it stays aligned with the canonical source of truth used by the `delete-account` edge function.

Sign-out is idempotent: `apps/web/src/app/(auth)/logout/route.ts` exports both `GET` and `POST` from a single shared handler that calls `auth.signOut()` and redirects to `/`.

## Event Collection Flow

### Public collection entrypoints

QR and NFC entrypoints live in Supabase Edge Functions.

Responsibilities:

- validate request shape
- enforce rate limiting and replay protection
- verify QR/NFC authenticity
- resolve customer or device identity when available
- find the active program and hand off to the shared processor

### Shared backend processor

`packages/supabase/functions/_shared/process-event.ts` exports `processEvent()`, called in-process by `collect-qr`, `collect-nfc`, and `transaction-event`. There is no HTTP hop; collection Edge Functions invoke it as a TypeScript module.

Responsibilities:

- validate source and payload
- promote the authenticated collection device when both `customer_id` and `device_id` are known
- find or create the correct customer card
- call the DB RPC that applies the collection update atomically
- return an enriched response for UI consumers

### Database invariants

The deepest collection rules live in Postgres through `process_collection_event` and related SQL logic.

This keeps:

- event insertion
- card counter updates
- threshold-based reward issuance
- authenticated reward redemption
- trusted-device merge and claim rules
- row locking and consistency

inside the backend transaction boundary instead of duplicating logic in app code.

## Auth Merge Flow

1. Mobile sign-in/sign-up resolves the current `device_id`.
2. Mobile calls `public.reconcile_device_on_auth(p_device_id)`.
3. Backend checks the trusted/current device for that account.
4. Anonymous cards for that device are either claimed directly or merged into an existing authenticated card for the same program.
5. Existing `loyalty_events` and `rewards` stay attached to the card lineage, so web activity keeps the same rows while the customer identity now resolves through `profiles`.
6. Identity-scoped modifier claims are reconciled: duplicate `first_visit_double` bonuses across the anon and authed identities are compensated (stamp subtracted from the transferred total, the anon event's `value` decremented to match, metadata annotated with `compensated_first_visit_double` and `value_adjusted_at_merge`, anon-side reward expired when the subtraction crosses a threshold backwards), and device-scoped claims for the trusted device are cleaned up. The merge result reports `compensated_bonuses` alongside the card/event/reward counts.

### Client-side resilience (mobile)

The mobile client is the single point where auth + merge can be interrupted by a network fault mid-flight. Three primitives keep this self-healing:

- `apps/mobile/lib/network-retry.ts` — `retryWithBackoff` wraps `supabase.auth.signInWithPassword` / `supabase.auth.signUp`. Retries are **allowlist-only** (`TypeError: Network request failed`, `AbortError`, `ECONNRESET/ETIMEDOUT/ENETUNREACH`, HTTP 502/503/504). Auth rejections, validation errors, and rate limits are never retried.
- `apps/mobile/lib/pending-merge.ts` — if `reconcile_device_on_auth` throws after a successful signup/signin, an AsyncStorage flag is written instead of blocking the user. Signup succeeds; merge is deferred.
- `apps/mobile/hooks/useAuth.ts` — subscribes to `onAuthStateChange`; on `SIGNED_IN` or `TOKEN_REFRESHED` with a pending flag, replays `mergeDeviceCardsToAccount()` (same retry wrapper, max 5 attempts with exponential backoff). Token refresh fires ~hourly and on app foreground, so orphaned device cards typically get adopted within one auth cycle.

Result: a single packet loss during signup no longer aborts the flow, and a merge that fails after the auth leg is self-healing rather than silent.

## Data Flow Summary

### Web

1. server component loads data through the cookie-bound server client
2. client component submits writes through the browser client
3. shared schemas and types keep UI payloads aligned with backend expectations

### Mobile

1. app restores session from AsyncStorage
2. mobile reads/writes through the mobile Supabase client
3. scan flows hit backend collection entrypoints
4. backend verifies and processes events
5. mobile reads visible card state through authenticated ownership or the narrow anonymous-card RPCs (`get_visible_stamp_cards`, `get_card_redirect_target`)
6. mobile reads Explore discovery through required-city public RPCs (`get_public_explore_cities`, `get_public_explore_businesses`, `get_public_explore_locations_in_view`)
7. offline queue buffers retryable events when needed

## Security Model

- Supabase Auth handles identity
- RLS protects data access
- privileged operations use backend/server-side clients and Edge Functions
- collection paths rely on cryptographic verification, replay protection, and rate limiting
- sensitive backend logic should not be moved entirely into app code
