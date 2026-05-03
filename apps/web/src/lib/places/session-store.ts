// In-memory record of which place_ids each user has recently seen via
// autocomplete or details. Used by /api/places/photo to scope authorization
// to places the user actually selected (not arbitrary place_ids someone tries
// to feed us).
//
// Survives HMR via globalThis. Per-user TTL of 30 minutes. Bounded LRU per
// user (max 200 places) so a curious user can't grow this unbounded.

import 'server-only';

const TTL_MS = 30 * 60 * 1000;
const MAX_PER_USER = 200;

type UserMap = Map<string, number>; // place_id -> firstSeen
type Store = Map<string, UserMap>;  // user_id -> place_id map

const globalKey = '__BONUSCARD_PLACES_SESSION_STORE__';

function getStore(): Store {
  const g = globalThis as unknown as Record<string, Store | undefined>;
  if (!g[globalKey]) {
    g[globalKey] = new Map();
  }
  return g[globalKey]!;
}

function pruneUser(userMap: UserMap): void {
  const cutoff = Date.now() - TTL_MS;
  for (const [pid, t] of userMap) {
    if (t < cutoff) userMap.delete(pid);
  }
  // LRU cap: drop oldest beyond MAX_PER_USER.
  if (userMap.size > MAX_PER_USER) {
    const sorted = [...userMap.entries()].sort((a, b) => a[1] - b[1]);
    const toDrop = sorted.slice(0, userMap.size - MAX_PER_USER);
    for (const [pid] of toDrop) userMap.delete(pid);
  }
}

export function recordPlacesSeen(userId: string, placeIds: readonly string[]): void {
  if (placeIds.length === 0) return;
  const store = getStore();
  let userMap = store.get(userId);
  if (!userMap) {
    userMap = new Map();
    store.set(userId, userMap);
  }
  const now = Date.now();
  for (const pid of placeIds) {
    userMap.set(pid, now);
  }
  pruneUser(userMap);
}

export function wasRecentlySeen(userId: string, placeId: string): boolean {
  const store = getStore();
  const userMap = store.get(userId);
  if (!userMap) return false;
  pruneUser(userMap);
  return userMap.has(placeId);
}

// Test-only — clear the global store between tests.
export function _resetForTests(): void {
  const g = globalThis as unknown as Record<string, Store | undefined>;
  delete g[globalKey];
}
