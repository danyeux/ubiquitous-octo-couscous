# Data Model

## Purpose

Map the core backend entities, relationships, RPCs, and security assumptions that shape product behavior.

## When To Read

- Read before changing Supabase schema, migrations, RPCs, Edge Functions, or any feature that depends on business entities.

## Primary Source Files

- `packages/supabase/migrations/20260420214150_baseline.sql`
- `packages/supabase/migrations/20260501163826_unified_onboarding.sql`
- `packages/supabase/functions/_shared/process-event.ts`
- `packages/supabase/functions/collect-qr/index.ts`

## Update This Doc If You Change

- core tables or relationships
- key RPCs
- collection-event behavior
- reward lifecycle behavior
- security/RLS assumptions

## Core Entities

### `profiles`

- One row per authenticated Supabase user.
- Auto-created from `auth.users` via trigger.
- Stores user-facing profile data such as email, full name, avatar, and locale.
- `role` column is constrained to `'user' | 'admin'` only. Dashboard access is derived, not stored: a user needs a `businesses` row with completed onboarding (`onboarded_at` plus at least one published map-ready location). Business creation happens through `complete_business_onboarding()` and does NOT touch `role`.

### `businesses`

- Merchant account owned by a profile.
- Holds business identity, locale/currency, analytics timezone, and subscription fields.
- Parent for loyalty programs, locations, API keys, tags, and webhooks.
- `owner_id` has a `UNIQUE` constraint — one business per user. `complete_business_onboarding()` serializes onboarding with a row lock and the unique constraint remains the final enforcement against same-user races.
- `logo_url` is the **single source of truth** for the business's identity image (BonusCard header, web navbar/sidebar, marketing nav). Auto-seeded from the Google Place photo at onboarding (see Decision 019); replaceable + removable from Settings; `null` → render the deterministic initials chip via `<PlaceholderAvatar>` / `<BusinessAvatar>`. The pre-Phase-2 columns `avatar_url`, `avatar_cached_at`, `avatar_source`, and `avatar_google_place_id` are gone. **Mobile customer profile avatars** live on `profiles.avatar_url` — untouched, separate concept.

### `cities`

- Supported mobile Explore cities.
- The mobile Explore city filter is required and cannot be cleared.
- Locations reference a normalized `city_id` so discovery does not fragment across raw city text variants.

### `business_locations`

- Customer-visitable physical branch/address for a business.
- Statuses are `draft`, `published`, `paused`, and `archived`.
- Only `published` locations with valid coordinates and `geocoding_status = 'ready'` are public/mobile-visible.
- There is intentionally no primary location; Explore list cards summarize locations within the selected city instead of picking an arbitrary main branch.
- Loyalty programs and customer cards remain business-wide, so multiple locations do not duplicate cards.

### `loyalty_programs`

- Loyalty program belonging to a business.
- Supports `stamps` or `points`.
- Configures collection methods and core reward thresholds/rules.
- `card_theme` is JSONB, schema v2 (see Decision 018):
  - Required: `theme_mode: 'basic' | 'advanced'`.
  - Basic mode: `primary_color`, `secondary_color` (everything else is auto-derived at render time via `deriveBasicTheme()`).
  - Advanced mode: `card_bg_color` (nullable), `filled_stamp_color`, `filled_stamp_bg`, `empty_stamp_bg`, `complete_border_color` (nullable).
  - Common: `stamp_icon` (one of `STAMP_ICON_KEYS`), `stamp_shape: 'auto' | 'circle' | 'pill'`.
  - Both basic and advanced value sets may be present simultaneously — the editor preserves the inactive set across mode toggles. Validation in `packages/shared/src/validation/loyalty-program.ts` uses `.strict()`, so legacy fields (`accent_color`, `empty_stamp_color`, `stamp_shape: 'rounded' | 'square'`) hard-error.

### `customer_cards`

- A customer's progress in one program.
- May be authenticated (`customer_id`) or anonymous (`device_id`, `is_anonymous`).
- Holds current stamp and point balances.
- For stamp programs, `current_stamps` is the customer's unspent stamp balance.

### `loyalty_events`

- Append-only event log for collections and merges.
- Tracks source, value, metadata, and card/program linkage.
- Core audit trail for loyalty activity.

### `rewards`

- Reward created when program conditions are met.
- Linked to a card and program.
- Moves through statuses such as `available`, `redeemed`, and `expired`.
- Stamp rewards are earned when a collection crosses a new `stamp_target` threshold.
- Redeeming one reward consumes exactly one `stamp_target` from the owning authenticated card.

### `account_devices`

- Trusted-device state for authenticated accounts.
- Tracks the current mobile device that is allowed to re-merge anonymous progress after sign-in.

### `business_modifier_claims`

- Per-(business, modifier) claim rows used to enforce once-per-identity stamp bonuses (currently `first_visit_double`).
- Keyed either by `customer_id` (account-scoped) or `device_id` (anonymous-scoped), never both.
- Collection path writes a claim when a bonus is actually granted.
- Merge path reconciles cross-identity duplicates: if the customer already has a claim, the anon-side bonus is compensated (stamp subtracted from the transferred total, the triggering anon event's `value` decremented so every downstream reader of `loyalty_events.value` stays consistent, reward expired if threshold is crossed backwards) at merge time, and device-scoped rows for the trusted device are cleaned up.

### `nfc_tags`

- NFC collection configuration for a business/program.
- Stores tag identity, activity state, and key references/counters.

### `qr_configs`

- QR collection configuration for a program.
- Stores QR secret and rotation settings.

### `widget_configs`

- Configuration for web-widget style collection or display flows.

### `business_api_keys`

- API keys issued to a business for external/service integrations.

### `business_webhooks`

- Outbound webhook destinations and event subscriptions for a business.

### `rate_limit_counters`

- Service-role-only table used by backend rate-limiting logic.

## Relationship Summary

- profile -> owns at most one business (UNIQUE on `businesses.owner_id`)
- business -> has many loyalty programs and locations
- city -> has many business locations
- loyalty program -> has many customer cards, events, rewards, tags/configs
- customer card -> belongs to one program and may belong to one profile
- customer card -> has many loyalty events and rewards

## Important Backend RPCs / SQL Functions

### `process_collection_event`

Primary collection RPC.

Responsibilities:

- lock the card row
- insert the loyalty event
- update stamp/point totals
- create rewards only when a new threshold boundary is crossed
- keep the collection update atomic

### `reconcile_device_on_auth`

Canonical merge-on-auth RPC.

Responsibilities:

- validate the trusted/current device for the authenticated user
- find anonymous cards by device
- merge into an existing authenticated card when one exists
- otherwise claim the anonymous card for the user
- preserve reward rows and historical loyalty events so web activity can resolve the same history to a named profile after merge
- compensate cross-identity duplicate `first_visit_double` bonuses: if the customer already has a business-level claim, subtract 1 stamp from the transferred total, decrement the anon event's `value` by 1 (so `SUM(loyalty_events.value)` stays in lock-step with the card balance across all consumer RPCs and the `business_stats_daily` matview), annotate the anon event metadata with `compensated_first_visit_double: true`, `compensation_stamps: 1`, and `value_adjusted_at_merge: true`, and expire the newest anon-side `available` reward when the subtraction crosses a threshold backwards
- clean up device-scoped `business_modifier_claims` rows for the trusted device after merge (customer-scoped claims become authoritative)
- return `compensated_bonuses: integer` alongside the merge counts

### `redeem_reward`

Canonical reward redemption RPC.

Responsibilities:

- require an authenticated caller
- verify card ownership
- lock the reward and card rows
- mark the reward as redeemed
- insert a `redeem` loyalty event
- subtract exactly one `stamp_target` from `current_stamps`

### `get_visible_stamp_cards`

Canonical read RPC for mobile stamp-card state.

Responsibilities:

- return authenticated cards for `auth.uid()` callers
- return anonymous cards only through the narrow device-id-based RPC surface for signed-out callers
- expose card progress and the oldest available reward when relevant
- compute `has_available_reward` from reward-row presence (`status='available'` and not expired) uniformly for anon and auth callers
- hide reward identifiers (`oldest_available_reward_id`, `oldest_available_reward_code`, `oldest_available_reward_expires_at`) from anonymous callers; the reward label stays visible so the UI can prompt sign-in to redeem

### `get_card_redirect_target`

Canonical read RPC for resolving a mobile card id back to the owning business route without broad anonymous `customer_cards` table access.

### `get_public_explore_cities`

Canonical public read RPC for available Explore cities.

Responsibilities:

- return only cities that currently have at least one discoverable business
- include the number of available businesses per city
- provide city center coordinates for initial map/list context

### `resolve_city_for_place` / `match_city_for_place`

Canonical Google Places city-resolution helpers for web onboarding and Settings location management.

Responsibilities:

- match Google address components against supported `cities.name` and `cities.aliases`
- use exact comparisons after case-folding and `unaccent`, not fuzzy matching
- evaluate `locality`, then `postal_town`, then `administrative_area_level_2`
- return structured match metadata from `resolve_city_for_place` for API/UI diagnostics
- return only `uuid` from `match_city_for_place` for SQL invariants such as `complete_business_onboarding`
- keep unsupported countries and city lookup failures separate from true unsupported Czech cities in app routes

### `add_business_google_place_location`

Canonical mutation RPC for adding additional places from web Settings.

Responsibilities:

- require `auth.uid()` and derive the business from `businesses.owner_id`
- re-use `match_city_for_place` so additional locations follow the same supported-city rules as onboarding
- insert locations as `published` and map-ready with Google provenance fields populated
- return idempotently when the same business adds an already-attached Google place
- reject globally claimed active places through the partial unique `google_place_id` invariant

### `get_public_explore_businesses`

Canonical public read RPC for mobile Explore list rows.

Responsibilities:

- require `p_city_id`; never fall back to all cities
- return one row per business in the selected city
- include a representative nearest/alphabetical location within that city and the location count
- return only businesses with an active program and at least one published map-ready location in the selected city

### `get_public_explore_locations_in_view`

Canonical public read RPC for future map markers.

Responsibilities:

- require `p_city_id`
- return one row per published map-ready location inside the requested viewport
- keep markers scoped to the selected city even if the viewport crosses city boundaries

### `calculate_business_stats`

Aggregates business-level metrics across programs, cards, events, and rewards.

### `get_overview_metric_series`

Canonical backend path for dashboard KPI sparkline data.

Responsibilities:

- resolve the business-owned analytics timezone from `businesses.timezone`
- verify the authenticated caller owns the business before returning any rows
- generate complete dashboard KPI bucket series for `today`, `week`, `month`, and `all`
- return future buckets as `null` values instead of zero so the UI can distinguish unfinished periods from completed empty periods
- keep KPI sparkline semantics aligned with dashboard overview metrics for `stamps`, `first_visits`, `return_visits`, and `redeemed`

### `complete_business_onboarding`

Single-RPC business creation; replaces the dropped `register_business`.

Responsibilities:

- atomic create-or-update of `businesses` + first published `business_locations` row + AES key generation under a `SELECT ... FOR UPDATE` lock keyed by `owner_id`
- idempotent same-place re-submit; cross-user collision returns `PLACE_ALREADY_CLAIMED`
- mark `businesses.onboarded_at` so the auth gate can transition the user from onboarding to dashboard
- never write `profiles.role` — business-owner status is derived from `businesses` row existence

### `get_auth_context`

Single-call proxy auth context.

Responsibilities:

- return `{ has_business, onboarded, has_published_location, business_id }` for the current `auth.uid()`
- consumed by `apps/web/src/proxy.ts` and `apps/web/src/lib/auth.ts:requireOnboardedBusiness()` to gate dashboard access

### `get_paginated_activity`

Single source of truth for activity event lists across web surfaces.

Responsibilities:

- support filters: type, visit (first/return), source (nfc/qr/pos/manual), since-date, free-text search
- enforce business ownership for the authenticated caller
- shared by the dashboard recent-stamps widget and the full activity history page; renderers (`RecentStampsTable`, `ActivityTable`) are per-surface but the data contract is one

### `get_public_business_locations` / `get_business_locations_admin` / `business_has_published_location` / `upsert_business_location`

Location management RPCs.

Responsibilities:

- public Explore reads (`get_public_business_locations`) are anon/auth callable and city-scoped
- dashboard admin reads (`get_business_locations_admin`) and writes (`upsert_business_location`) are authenticated-only
- `business_has_published_location` is the SECURITY DEFINER helper used by RLS to check explore eligibility without exposing `business_locations` to anonymous selects

## Security / Ownership Assumptions

- RLS is enabled on core user/business/program/card/event/reward tables.
- Service-role-only backend paths handle sensitive operations such as rate limiting and internal event processing.
- App code should assume backend security is enforced by a combination of RLS, server-side helpers, and Edge Function gates.

## Entities Most Often Touched Together

- program creation/editing: `businesses`, `loyalty_programs`, related QR/NFC config
- collection flows: `loyalty_programs`, `customer_cards`, `loyalty_events`, `rewards`
- auth merge/account work: `profiles`, `customer_cards`, `loyalty_events`, `rewards`
- integrations: `business_api_keys`, `business_webhooks`
