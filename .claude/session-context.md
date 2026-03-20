# Session Context — 2026-03-20

## What Was Done

Implemented the "Make Existing App Work" plan: QR stamp prototype with local storage, no backend needed.

### Files Changed (5 modified, 1 new)

#### 1. `apps/mobile/lib/local-stamps.ts` — NEW
- Thin AsyncStorage wrapper. Key: `@bonuscard/stamps`, value: JSON map of `programId → StampCard`
- Exports: `getCards()`, `getCard(id)`, `addStamp(program)`, `clearAll()`
- All stamp data persists locally via `@react-native-async-storage/async-storage`

#### 2. `apps/mobile/components/QRScanner.tsx` — REWRITTEN
- Was: placeholder with no real camera, props `{ isActive, onScan?, error }`
- Now: real scanning using `CameraView` from `expo-camera` with `onBarcodeScanned`
- Simplified props to `{ onScan: (data: string) => void }`
- Requests camera permission on mount, 1s cooldown to prevent double-scans
- Shows viewfinder overlay on top of camera feed

#### 3. `apps/mobile/hooks/useStampCollection.ts` — REWRITTEN
- Was: parsed NFC URLs, called Supabase edge function `collect-nfc`, imported `supabase` and `nfc` libs
- Now: parses QR JSON `{ programId, businessName, programName, targetStamps }`
- On mount: `localStamps.getCard(programId)` → sets `stampInfo` with existing count
- `collectStamp()`: `localStamps.addStamp(...)` → updates state, sets `collected = true`
- Zero Supabase imports — won't crash without env vars
- `cardId` in StampInfo = `programId` (matches what `confirm.tsx:69` navigates to)

#### 4. `apps/mobile/hooks/useStamps.ts` — REWRITTEN
- Was: fetched `customer_cards` from Supabase with joins on `loyalty_programs` and `businesses`
- Now: `refresh()` calls `localStamps.getCards()`, no Supabase imports
- `StampCard` interface unchanged (exported from here, used everywhere)
- `getCard(id)` searches local cards by `id` (which equals `programId`)

#### 5. `apps/mobile/hooks/useRewards.ts` — REWRITTEN
- Was: fetched from Supabase `rewards` table
- Now: returns `{ rewards: [], loading: false, ... }` — static empty data
- Keeps `card/[id].tsx` working without changes
- `Reward` interface preserved for type compatibility

#### 6. `apps/mobile/app/(tabs)/scan.tsx` — MODIFIED
- Removed `NFCReader` import (was pulling in NFC dependencies)
- QR mode: passes `onScan` to `QRScanner` (matches new simplified props)
- NFC mode: shows "NFC — Coming soon" text placeholder instead of NFCReader component

### Files NOT Changed (already working)
- `apps/mobile/app/(tabs)/cards.tsx` — card list screen
- `apps/mobile/app/card/[id].tsx` — single card detail screen
- `apps/mobile/app/stamp/confirm.tsx` — stamp confirmation flow
- `apps/mobile/components/StampCard.tsx` — card UI component
- `apps/mobile/components/StampGrid.tsx` — stamp grid UI
- `apps/mobile/app/_layout.tsx` — no auth gating, works as-is

## QR Code Format

```json
{"programId":"demo-coffee","businessName":"Coffee House","programName":"Loyalty Card","targetStamps":8}
```

The app parses this JSON to identify the program/business. Generate at any free QR site.

## Architecture Decisions

- **`programId` is used as the card `id`** — this is how `confirm.tsx` navigates to `/card/${stampInfo.cardId}` and `card/[id].tsx` finds the card via `useStamps().getCard(id)`
- **No Supabase imports in any modified hook** — the app won't crash when `SUPABASE_URL` / `SUPABASE_ANON_KEY` env vars are missing
- **AsyncStorage persistence** — stamps survive app kills, stored under key `@bonuscard/stamps`
- **expo-camera requires a physical device** — won't work in simulator

## How to Test

1. Generate QR code with the JSON above
2. `pnpm install && pnpm dev:mobile`
3. Open in Expo Go on a physical phone
4. Scan tab → point at QR → confirm → stamp collected → view card
5. Scan again → count increments
6. Kill app, reopen → stamps persisted

## What's Next (not started)

- Rewards logic (currently stubbed)
- NFC scanning (currently "Coming soon")
- Backend integration (Supabase edge functions)
- Auth flow
- The rest of the phased implementation from CLAUDE.md
