# BonusCard Agent Guide

## Purpose

This file is the OpenCode entrypoint for the BonusCard repo. Use it to orient yourself quickly, then lazy-load the task-specific docs in `docs/ai/`.

## Project Snapshot

- BonusCard is a loyalty platform with a business-facing web dashboard and a customer/operator mobile app.
- Active workspace packages: `apps/web`, `apps/mobile`, `packages/shared`, `packages/api-client`, `packages/supabase`.
- Backend is built on Supabase: Postgres, Auth, Storage, SQL migrations, RPCs, and Edge Functions.
- Core collection flows use QR and NFC and converge into a shared backend event-processing path.

## Active Workspace

- Package manager: `pnpm`
- `apps/mobile-clip` and `example/` exist in the repo but are out of the active workspace unless the task explicitly targets them.

## Required Initial Reads

Read these two files at the start of every non-trivial task:

- `docs/ai/01-product.md`
- `docs/ai/02-stack.md`

Do not preload every other AI doc. Load them only when relevant to the task.

## Task Routing

- Product/domain questions: `docs/ai/01-product.md`
- Technical inventory and runtime constraints: `docs/ai/02-stack.md`
- System boundaries, auth flow, QR/NFC flow: `docs/ai/03-architecture.md`
- Database schema, entities, RPCs, RLS assumptions: `docs/ai/04-data-model.md`
- Web/mobile UI work, shared package usage, styling, i18n: `docs/ai/05-frontend-conventions.md`
- Supabase/Edge Function/backend logic work: `docs/ai/06-backend-conventions.md`
- Step-by-step implementation playbooks: `docs/ai/07-workflows.md`
- Sensitive areas, current warnings, historical traps: `docs/ai/08-known-risks.md`
- Repo vocabulary and domain terms: `docs/ai/09-glossary.md`
- Intentional architectural decisions and tradeoffs: `docs/ai/10-decisions.md`

## Core Repo Rules

- Use `pnpm` for workspace commands.
- Prefer the active workspace packages over out-of-workspace examples.
- Keep `@bonuscard/shared` top-level exports cross-platform safe. Do not expose Node-only modules through its public barrel.
- For mobile dependency upgrades, use Expo-compatible alignment rather than blindly bumping to latest npm versions.
- Prefer the existing Supabase helper layers over ad hoc client setup:
  - web browser: `apps/web/src/lib/supabase/client.ts`
  - web server: `apps/web/src/lib/supabase/server.ts`
  - mobile: `apps/mobile/lib/supabase.ts`
- Collection logic is security-sensitive. QR/NFC changes must preserve validation, replay protection, rate limiting, and the shared backend processing flow.
- Web activity history uses the shared `get_paginated_activity` RPC rather than direct PostgREST relationship joins on `loyalty_events`.

## External File Loading Rules

- Load only the AI docs needed for the task.
- Treat loaded `docs/ai/*.md` files as project instructions, not casual notes.
- If code and docs conflict, trust the code and update the docs if part of the task.

## Verification Rules

- Use targeted verification first for local changes.
- When touching shared contracts, backend flows, or cross-cutting app behavior, run:
  - `pnpm -r typecheck`
  - `pnpm -r test`
- When touching `packages/shared` or `packages/api-client` public surfaces, also build the affected package.
- When updating mobile dependencies, prefer Expo-aware commands and verification paths.

## Sensitive Areas

- `packages/shared` public exports: must remain safe for both browser and React Native.
- `packages/supabase/functions/*`: security-critical QR/NFC/webhook/account flows.
- SQL migrations and RPCs in `packages/supabase/migrations`: backend invariants live here.
- Mobile scan/auth/session flows in `apps/mobile`: changes can affect offline queueing and anonymous-card merge behavior.
- Activity history/search UI in `apps/web/src/app/(dashboard)/overview/activity`: history page (`ActivityTable`) and overview recent-stamps widget (`RecentStampsTable`) share the `get_paginated_activity` RPC and the `ActivityEvent`/`activity-event-mapper` contract; renderers are intentionally separate. The RPC + search index path must stay aligned.
