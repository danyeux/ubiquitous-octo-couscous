# Product

## Purpose

Describe what BonusCard is, who uses it, and the business flows the codebase is built around.

## When To Read

- Read at the start of every non-trivial task.
- Re-read before making assumptions about user roles, loyalty flows, or domain terms.

## Primary Source Files

- `packages/supabase/migrations/20260420214150_baseline.sql`
- `packages/supabase/migrations/20260501163826_unified_onboarding.sql`
- `packages/supabase/functions/collect-qr/index.ts`
- `packages/supabase/functions/_shared/process-event.ts`
- `apps/web/src/app/(dashboard)/**`
- `apps/mobile/app/**`

## Update This Doc If You Change

- core user journeys
- core loyalty entities
- supported collection methods
- reward issuance or redemption behavior
- authenticated vs anonymous card behavior

## Product Summary

- BonusCard is a loyalty platform for businesses running stamp- or point-based reward programs.
- Businesses manage programs from the web dashboard.
- Customers and operators interact through the mobile app and scan/collection flows.
- Supabase handles auth, persistence, backend logic, and event-processing infrastructure.

## Primary Users

- Business owner: configures the business, creates programs, views activity and stats, manages rewards and settings.
- Business staff/operator: uses redemption and scanning-related interfaces.
- Customer: collects stamps or points, receives rewards, and may begin anonymously before signing in.

## Core Domain Entities

- Profile: authenticated user identity synced from Supabase Auth.
- Business: merchant account that owns loyalty programs.
- City: supported discovery city used as the required Explore scope.
- Business location: customer-visitable branch/address for a business.
- Loyalty program: stamp or points program tied to one business.
- Customer card: a customer's progress in a specific program.
- Loyalty event: one collection or merge event recorded for a card.
- Reward: reward generated when a stamp threshold or other program rule is satisfied.
- NFC tag / QR config: collection-channel configuration for a program.
- Business API key / webhook: integration surface for external systems.

## Core Product Flows

1. A user signs up and gets a profile.
2. The user creates or manages a business.
3. The business creates one or more loyalty programs.
4. The business adds and publishes at least one customer-visitable location in a supported city.
5. Programs are configured for collection methods such as QR or NFC.

6. A customer or operator scans QR or NFC.
7. Backend verifies the collection request.
8. The event is recorded against a customer card.
9. Card balances are updated.
10. A reward may be issued if a threshold is reached.

11. A customer may collect anonymously using a device-bound card.
12. When the customer signs in on a trusted device, anonymous cards can be merged or claimed into the authenticated account.
13. Existing activity rows keep their timestamps, sources, and values; after merge, business-side activity resolves the customer column to the signed-in profile instead of `Anonymous`.

14. Rewards are created when program criteria are satisfied.
15. Rewards move through statuses such as `available`, `redeemed`, or `expired`.
16. For stamp programs, `current_stamps` represents the customer's unspent balance, rewards are issued on threshold crossing, and redeeming one reward subtracts exactly one `stamp_target`.
17. Reward redemption is an authenticated action; anonymous users can collect and become redeem-eligible, but must sign in before redemption.

## Business Rules That Matter

- Programs currently support `stamps` and `points`.
- Mobile Explore is always scoped to one selected city; the city filter is required and cannot be cleared.
- Businesses are discoverable in Explore only when they have an active program and at least one published, map-ready location in the selected city.
- Loyalty programs and customer cards remain business-wide; multiple locations do not create duplicate customer cards.
- Collection sources include `nfc`, `qr`, `pos_api`, `web_widget`, `manual`, and `merge`.
- Collection events are security-sensitive and processed through validated backend paths.
- Reward creation is a backend responsibility and should not be implemented only in app code.
- Anonymous card data is temporary and tied to trusted device-based collection until merged or claimed.
- The product intentionally preserves loyalty activity history during merge; only customer identity attribution changes once the card belongs to a real profile.

## In Scope

- loyalty programs
- collection events
- anonymous and authenticated customer progress
- rewards and redemption state
- business analytics and operational tooling

## Out Of Scope For Normal Product Work

- `apps/mobile-clip`
- `example/`

Those directories are kept in the repo but are not part of the active workspace product surface.
