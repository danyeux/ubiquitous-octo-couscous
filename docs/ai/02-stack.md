# Stack

## Purpose

Provide the current technical inventory, runtime constraints, and active workspace package map.

## When To Read

- Read at the start of every non-trivial task.
- Re-read before dependency updates, tooling changes, or environment-specific work.

## Primary Source Files

- `package.json`
- `pnpm-workspace.yaml`
- `apps/web/package.json`
- `apps/mobile/package.json`
- `packages/shared/package.json`
- `packages/api-client/package.json`
- `packages/supabase/config.toml`

## Update This Doc If You Change

- package manager or workspace layout
- framework/runtime versions
- major libraries
- testing/build/tooling setup
- Supabase platform assumptions

## Workspace

- Package manager: `pnpm` (`packageManager: pnpm@9.1`)
- Active workspace packages: `apps/web`, `apps/mobile`, `packages/shared`, `packages/api-client`, `packages/supabase`

## Web App

- Framework: Next.js `16.2.3`
- Runtime: React `19.2`, React DOM `19.2`
- Language: TypeScript `6.0.2`
- UI library: HeroUI React `3.0`
- Styling: Tailwind CSS `4`, `@tailwindcss/postcss`, `tailwind-variants`
- Fonts: Fira Sans via `next/font/google`
- Theme handling: `next-themes`
- Icons: `@phosphor-icons/react`
- QR rendering: `qrcode`
- Supabase access: `@supabase/ssr` `0.10.2`, `@supabase/supabase-js` `2.103.2`
- Testing: Vitest `4.1`

## Mobile App

- Framework: Expo SDK `54` (`expo` `54.0.33`)
- Runtime: React `19.1`, React Native `0.81.5`
- Router: Expo Router `6.0`
- Language: TypeScript `5.9.3`
- UI library: HeroUI Native `1.0`
- Styling: Tailwind CSS `4`, Uniwind `1.6`, `tailwind-variants`, `tailwind-merge`
- Fonts: `@expo-google-fonts/fira-sans`
- Mobile state/auth storage: AsyncStorage-backed Supabase session persistence
- Key native/UI packages: `@gorhom/bottom-sheet` `5.2`, `react-native-reanimated` `4.1`, `react-native-gesture-handler` `2.28`, `react-native-safe-area-context` `5.6`, `react-native-screens` `4.16`, `react-native-svg` `15.12`, `react-native-worklets` `0.5`
- Device features: `expo-camera`, `expo-haptics`, `expo-localization`, `expo-secure-store`, `react-native-nfc-manager`
- Icons: `phosphor-react-native`
- Supabase access: `@supabase/supabase-js` `2.103.2`
- i18n: `i18next` `26.0`, `react-i18next` `17.0`
- Testing: Vitest `4.1`

## Shared Packages

### `@bonuscard/shared`

- Purpose: shared types, constants, validation, and cross-platform-safe utilities
- Build output: `dist`
- Validation library: Zod `4.3`
- Language: TypeScript `6.0.2`
- Testing: Vitest `4.1`

### `@bonuscard/api-client`

- Purpose: typed SDK for API-style access
- Build output: `dist`
- Language: TypeScript `6.0.2`
- Testing: Vitest `4.1`

## Backend Platform

- Platform: Supabase
- Active development database: linked remote Supabase project. The project is still pre-launch/dev, but the team currently does **not** run a local Supabase stack by default.
- Local config exists at `packages/supabase/config.toml`, but use it only when a task explicitly sets up local Supabase.
- Database: PostgreSQL `17`
- Auth: Supabase Auth
- Storage: Supabase Storage enabled
- Edge runtime: enabled

## Backend Building Blocks

- SQL migrations in `packages/supabase/migrations`
- Edge Functions in `packages/supabase/functions`
- Security and business logic are split across RLS, SQL functions/RPCs, Edge Functions, and app-level Supabase clients.

## Tooling

- Type checking: `tsc`
- Testing: `vitest`
- End-to-end flows: Maestro (`maestro/README.md`)
- Web routing: Next App Router
- Mobile routing: Expo Router

## Runtime Constraints

- `@bonuscard/shared` top-level exports must remain cross-platform safe.
- Mobile dependency upgrades should follow Expo-compatible alignment, not arbitrary latest-version bumps.
- `apps/mobile-clip` and `example/` are not part of the active workspace.

## Current Note

- Mobile install may still show a transitive `react-dom` peer warning through Expo Router's optional web-side dependency chain. Current workspace typecheck and tests pass despite that warning.
- Schema changes must be applied to the linked remote Supabase project during development, not only written as local migration files, unless the user explicitly says they are using a local Supabase environment.
