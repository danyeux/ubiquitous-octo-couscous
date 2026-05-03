# Glossary

## Purpose

Normalize the product and technical vocabulary used across the repo.

## When To Read

- Read when terminology is unclear or a task refers to domain language without enough context.

## Primary Source Files

- `packages/supabase/migrations/20260420214150_baseline.sql`
- `packages/supabase/migrations/20260501163826_unified_onboarding.sql`
- `packages/shared`

## Update This Doc If You Change

- core domain terms
- entity naming
- major workflow terminology

## Domain Terms

- BonusCard: the overall loyalty platform.
- Profile: the app-level user profile linked to a Supabase Auth user.
- Business: a merchant account that owns loyalty programs.
- Loyalty program: a business-owned rewards program, currently `stamps` or `points`.
- Customer card: a customer's progress record for one loyalty program.
- Anonymous card: a device-bound customer card with no authenticated customer attached yet.
- Loyalty event: a recorded collection or merge event on a card.
- Reward: a reward created for a card/program when criteria are met.
- Collection method: the allowed way a program records progress, such as QR or NFC.

## Technical Terms

- RLS: Row Level Security in Postgres/Supabase.
- RPC: SQL function exposed through Supabase/Postgres as a callable backend operation.
- Edge Function: server-side Supabase function used for public entrypoints and orchestration.
- Service role: privileged backend access path not meant for untrusted clients.
- Shared barrel: top-level export surface of `@bonuscard/shared`.

## Collection Terms

- QR collection: collecting progress through the QR validation/rotation flow.
- NFC collection: collecting progress through NFC tag validation.
- Replay protection: backend protection against reusing a token or collection request.
- Rate limiting: backend throttling of repeated collection requests.
- Merge event: event recorded when anonymous card data is merged into an authenticated account.
- Trusted device: the current mobile device an authenticated account allows to re-merge anonymous progress; tracked in `account_devices`.
- Stamp modifier: a per-program rule that can change the value of a stamp collection (`first_visit_double`, `streak_bonus`, `lucky_double`).
- First-visit bonus: one-time `first_visit_double` stamp granted on the first collection per business per identity.
- Bonus compensation: merge-time correction that undoes a duplicate `first_visit_double` when the same person claimed the bonus under both their anon and authed identities.

## Integration Terms

- Business API key: key used by a business integration to call backend-facing surfaces.
- Business webhook: outbound event delivery configuration for a business.
- Widget config: program config for a web-widget-like flow.
