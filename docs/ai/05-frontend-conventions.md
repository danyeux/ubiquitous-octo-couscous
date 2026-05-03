# Frontend Conventions

## Purpose

Capture the implementation rules for web and mobile frontend work so changes stay consistent with the current codebase and runtime constraints.

## When To Read

- Read before changing web UI, mobile UI, shared UI-facing logic, Supabase client usage in apps, or validation/i18n behavior.

## Primary Source Files

- `apps/web/src/lib/supabase/client.ts`
- `apps/web/src/lib/supabase/server.ts`
- `apps/mobile/lib/supabase.ts`
- `apps/mobile/lib/network-retry.ts`
- `apps/mobile/lib/auth-errors.ts`
- `apps/mobile/lib/pending-merge.ts`
- `apps/mobile/hooks/useAuth.ts`
- `apps/mobile/components/**`
- `apps/web/src/app/**`
- `packages/shared/src/index.ts`

## Update This Doc If You Change

- UI library usage patterns
- app-level Supabase client patterns
- shared package frontend boundaries
- routing or form conventions
- i18n or styling conventions
- mobile auth resilience primitives (`network-retry`, `auth-errors`, `pending-merge`) or the toast-based error surface

## General Rules

- Prefer existing app/package helpers over introducing parallel abstractions.
- Keep `@bonuscard/shared` as the source of shared schemas, types, constants, and cross-platform-safe utilities.
- Do not expose Node-only utilities through top-level shared exports used by web/mobile.
- Make the smallest correct change before inventing a new pattern.

## Web Conventions

- Use the existing Supabase helpers:
  - browser: `apps/web/src/lib/supabase/client.ts`
  - server: `apps/web/src/lib/supabase/server.ts`
- Use server-side Supabase access for server components and session-aware page loading.
- Use browser-side Supabase access for interactive client-side mutations.
- Keep Next App Router boundaries clear: server code on the server side, `'use client'` only where needed.
- Reuse `@bonuscard/shared` schemas for client-side validation when the domain contract already exists there.
- Prefer small local wrappers over hacking HeroUI internals when the app needs an extended API. Current example: `apps/web/src/components/ui/select.tsx` adds `clearable` while preserving HeroUI `Select` composition and valid DOM.
- For live server-backed filters, prefer local input state + debounced URL sync + `router.replace(...)` instead of firing a navigation on every keystroke.

## Mobile Conventions

- Use the existing mobile Supabase client in `apps/mobile/lib/supabase.ts`.
- Keep session persistence compatible with AsyncStorage-backed auth.
- Treat scan/auth/offline-queue flows as sensitive; preserve current operational behavior unless the task explicitly changes it.
- For mobile UI, stay consistent with the current HeroUI Native + Uniwind setup.
- Mobile Explore is always scoped to one selected city. The city selector can change cities but cannot be cleared, and Explore data should come from the public Explore RPCs rather than broad direct `businesses` table reads.
- Explore list cards show one row per business in the selected city. Multiple locations should be summarized by city/location count instead of choosing a primary location.
- Scan sheets must reset through one shared close path. Do not let QR/NFC scanner state, success state, or busy guards survive sheet close/reopen cycles.
- Keep scanner lifecycles session-bound: only mount or enable scanners while the relevant sheet/tab is actively open, and make each open/retry a fresh scan session.
- Auth calls (`supabase.auth.signUp`, `supabase.auth.signInWithPassword`) must go through `retryWithBackoff` from `lib/network-retry.ts` so transient transport failures don't surface to users. The allowlist is intentionally narrow — do not loosen `shouldRetry` to a default-true predicate.
- Any thrown auth/network error rendered to the user must be routed through `mapAuthError()` from `lib/auth-errors.ts`. Do not render `err.message` or `error instanceof Error ? error.message : '...'` into a UI component; raw Supabase text is not allowed on screen. Unknown errors map to `auth.errors.generic`.
- `reconcile_device_on_auth` failure after signup/signin must not block the user. On failure, set the pending-merge flag (`markMergePending`) and let the `onAuthStateChange` listener in `useAuth.ts` replay the merge. Do not bubble merge failures up as auth failures.
- Raw error logging is gated on `__DEV__` — no `console.error(err)` calls unconditional in production paths, to keep device logs free of Supabase internals.

## HeroUI Rules

### Web

- Use `@heroui/react` base components and `@heroui-pro/react` dashboard primitives where the dashboard has intentionally adopted Pro alternatives.
- Keep `@heroui-pro/react` imports inside client components. If a server component needs a Pro-only visual layer, expose it through a small `'use client'` wrapper instead of importing Pro directly in the server file.
- Follow HeroUI compound patterns directly for form and table components. Activity history and dashboard recent stamps use separate HeroUI `Table` renderers when their variants or behavior diverge.
- For search inputs, prefer HeroUI `SearchField` over a custom text input composition when the feature needs built-in clear-button behavior.
- Dashboard KPI widgets now use `@heroui-pro/react` primitives (`Widget`, `KPI`, `Segment`, `TrendChip`) directly from client components.
- Business timezone is a first-class web setting. Dashboard analytics, tooltip labels, and the visible dashboard time chips should be derived from `businesses.timezone`, not the viewer's browser timezone.
- Dashboard location management is Google-place-only. Do not expose manual street/city/lat/lng/status fields in Settings; additional places are added through the server-proxied Places flow and persisted as published, map-ready `business_locations` rows. `businesses.name` is the editable mobile Explore card title and appears once even when a business has multiple locations.

### Mobile

- Use `heroui-native` consistently.
- Keep required peer/runtime packages aligned with the Expo-compatible stack.
- Do not remove `@gorhom/bottom-sheet` while the app uses HeroUI Native bottom sheet components.

## Styling Rules

- Web styling is Tailwind CSS 4-based.
- Mobile styling is Tailwind CSS 4 + Uniwind.
- Preserve existing visual language instead of inventing a competing one.
- Prefer local, direct class updates over creating unnecessary new wrappers or theme helpers.
- Do not add wrapper `div`s or custom classes inside compound UI components when the existing slot layout already supports the desired result. For example, if `Widget.Header` already provides the correct row layout, render `Widget.Title` and actions as direct children instead of adding a flex wrapper just to restate the same behavior.
- Custom reusable colors on web live in `apps/web/src/app/globals.css` as theme tokens exposed through `@theme inline`. Current generic extra families are `info`, `highlight`, and `feature`, with chip helper classes built on their soft variants.
- Dashboard KPI sparkline charts currently use a single accent color. Trend meaning comes from `TrendChip` semantics (`success` / `danger` / neutral), not from per-card chart colors.

## Forms And Validation

- Validate domain-shaped payloads with shared schemas when possible.
- Keep validation errors user-readable.
- Avoid duplicating domain validation rules separately in web and mobile if `@bonuscard/shared` already owns them.
- Mobile form submission pattern: disable inputs (`TextField isDisabled={submitting}`) AND the submit button during the in-flight request, dismiss the keyboard on submit, and guard against double-submit with a `useRef` flag in addition to the boolean state. Surface success/failure via HeroUI Native Toast (`useToast` from `heroui-native/toast`), not inline Alert components — the form layout should not reserve vertical space for a potential error banner.

## Routing And Auth

- Web routing uses Next App Router.
- Mobile routing uses Expo Router.
- Auth should flow through existing Supabase client helpers, not raw ad hoc setup inside components.

## i18n

- Preserve the existing translation structure and key organization when adding strings.
- Do not hardcode new user-facing text if the surrounding feature is already localized.
- Activity filters and search placeholder text are localized; extend the existing `activity` namespace instead of introducing page-specific ad hoc keys.

## BonusCard Conventions

- The customer-facing loyalty card visual is one component name (`BonusCard`) with two platform renderers: `apps/web/src/components/bonus-card/BonusCard.tsx` and `apps/mobile/components/bonus-card/BonusCard.tsx`. Cross-platform-safe primitives — `BonusCardProps`, `resolveBonusCardState()`, `computeStampLayout()`, `deriveBasicTheme()`, `getBusinessInitials()`, `CARD_ELEVATION` — live in `packages/shared/src/components/bonus-card/`.
- The web editor preview, dashboard widget, and mobile cards list all render `BonusCard`. There is no `<CardPreview>` / `<StampCard>` / `<StampGrid>` anymore — `card-preview.tsx`, `StampCard.tsx`, and `StampGrid.tsx` have been deleted.
- `BonusCardProps.cardTheme` is required and must be a valid v2 theme (`theme_mode` set). Callers seed new programs with `DEFAULT_CARD_THEME` from `@bonuscard/shared`. Resolved render values come from `resolveCardTheme()`.
- `businessLogo` is `business.logo_url ?? business.avatar_url ?? null`. The component renders an initials chip when the resolved logo is null — never a broken image.
- Use HeroUI design tokens (`--surface`, `--accent`, `--radius-lg`, `--border`) and HeroUI / HeroUI Native `<Button>` for the Claim CTA. Do not import HeroUI compound `<Card>` primitives inside BonusCard — the visual is hand-built so the same markup matches between platforms.
- CR80 aspect (1.588:1) is enforced on every render surface, with 280–480 px width clamps. Card body always renders light (white surface) regardless of OS / app dark mode — cards are conceptually physical objects.
- `stamp-icon-map.tsx` is colocated with each platform's BonusCard. Both files carry `// SYNC WITH:` comments and must stay aligned with `STAMP_ICON_KEYS` in `packages/shared/src/constants/card-theme.ts`.
- The `card.*` i18n namespace (`apps/web/src/i18n/{cs,en}.json` and `apps/mobile/locales/{cs,en}.json`) owns BonusCard strings: `stamps_remaining_one/few/other`, `claim`, `complete`, `aria_stamp_progress`. Czech `_few` form is required for CLDR plurals 2–4.

## Activity History Conventions

- `apps/web/src/app/(dashboard)/overview/activity/activity-table.tsx` is the full history renderer. Dashboard recent stamps uses `apps/web/src/app/(dashboard)/overview/recent-stamps-table.tsx` with the same mapped activity data and the `secondary` table variant.
- `apps/web/src/app/(dashboard)/overview/activity/activity-event-mapper.ts` is the shared RPC-row-to-UI mapping layer. Reuse it rather than duplicating normalization logic in each page.
- Dashboard recent activity intentionally shows only the latest 5 records. `/dashboard/activity` remains the full paginated history page.
- Activity search is server-backed and debounced. Keep search state in the URL via `q`, but use local input state and debounced `router.replace(...)` for responsiveness.

## Do

- use existing Supabase helpers
- reuse shared types and schemas
- keep shared exports cross-platform safe
- verify affected app behavior with targeted tests/typechecks

## Do Not

- create duplicate Supabase setup paths
- put Node-only code into top-level shared exports
- update mobile dependencies outside Expo-compatible constraints
- replace established UI patterns without a concrete reason
