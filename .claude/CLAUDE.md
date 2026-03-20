# CLAUDE.md

This file provides guidance to Claude Code when working with the BonusCard codebase.

## Architecture

BonusCard is a digital loyalty platform with three layers:

1. **Collection Layer** — How stamps/points arrive (NFC, QR, POS API, Web Widget, Manual)
2. **Processing Layer** — `process-event` core: evaluates rules, creates loyalty_event, checks reward thresholds
3. **Delivery Layer** — Rewards, push notifications, webhooks, statistics

**Core insight:** A stamp/point is the result of a transaction event evaluated by rules — how it arrived doesn't matter. All collection methods feed the same `process-event` core. Adding a new collection method = adding a new entry point only; Processing + Delivery layers never change.

## Tech Stack

- **Monorepo:** pnpm workspaces
- **Backend:** Supabase (PostgreSQL + Deno Edge Functions)
- **Mobile:** Expo (React Native) with Expo Router
- **Web:** Next.js 15 App Router
- **Shared:** @bonuscard/shared (types, Zod validation, utils)
- **Testing:** Vitest
- **i18n:** cs (Czech) + en (English), backend sends keys not strings
- **Redis:** Upstash (rate limiting, QR single-use tokens)
- **Payments:** Stripe with automatic VAT per country

## Package Structure

```
packages/shared        — @bonuscard/shared (types, constants, validation, utils)
packages/api-client    — @bonuscard/api-client (npm SDK for POS integrations)
packages/supabase      — migrations, seed, edge functions, _shared helpers
apps/web               — Next.js business dashboard
apps/mobile            — Expo consumer app
apps/mobile-clip       — iOS App Clip (under 10MB)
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

## Key Conventions

### Collection Methods
- All methods are "equal citizens" — no hierarchy
- `COLLECTION_METHODS = ['nfc', 'qr', 'pos_api', 'web_widget', 'manual']`
- `loyalty_events.source`: nfc, qr, pos_api, web_widget, manual, merge
- Edge Functions pattern: method-specific validation → shared `process-event` core

### Subscription Tiers (gate quantity/complexity, not which methods exist)
- **Free:** 1 program, 1 method, 1 NFC tag, 50 customers, stamps only
- **Starter:** 1 program, 2 methods, 1 NFC tag, 500 customers, stamps+points, 1k API/day
- **Pro:** 5 programs, all methods, 5 NFC tags, unlimited customers, webhooks, unlimited API

### Security
- **NFC:** NTAG 424 DNA CMAC + counter, AES keys in Supabase Vault
- **QR:** TOTP rotating 30s + Redis single-use enforcement
- **API keys:** PBKDF2 310k iterations, timing-safe comparison
- **RLS:** All tables have Row Level Security policies

### Data Model
- **Multi-currency:** every monetary value is `(amount, currency_code)`, no currency-specific columns
- **Anonymous stamps:** device UUID based, merged on registration, 30-day window
- **Partitioning:** `loyalty_events` partitioned by month

### i18n
- Primary locale: Czech (cs), secondary: English (en)
- CI fails on missing translation keys (`pnpm i18n:check`)
- Backend sends translation keys, not translated strings

## Database Schema (Key Tables)

- `profiles` — user accounts (references auth.users)
- `businesses` — business entities with subscription tier
- `loyalty_programs` — programs with `collection_methods TEXT[]` and program_type (stamps/points)
- `customer_cards` — customer enrollment in programs (supports anonymous via device_id)
- `loyalty_events` — partitioned monthly, tracks all stamp/point events with source
- `rewards` — earned rewards with status tracking and expiry
- `nfc_tags` — NFC tag registry with CMAC keys
- `qr_configs` — QR TOTP configuration per program
- `widget_configs` — web widget configuration
- `business_api_keys` — hashed API keys with scopes
- `business_webhooks` — webhook endpoint registrations
- `business_stats_daily` — materialized daily statistics

## Phased Implementation

1. **Phase 1 (MVP):** NFC-only, App Clip, Android web fallback, anonymous stamps
2. **Phase 2:** Rewards, push notifications, QR method, statistics
3. **Phase 3:** Stripe billing, tier enforcement, social auth
4. **Phase 4:** POS API, API keys, test mode, webhooks, npm SDK
5. **Phase 5:** Web widget, multi-locale, advanced rules, analytics
