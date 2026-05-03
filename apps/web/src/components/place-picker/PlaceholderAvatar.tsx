'use client';

import { Avatar } from '@heroui/react';

// Deterministic initials avatar shown when a place has no photo (or its photo
// resource expired). Background color is derived from a hash of the seed so
// the same place always renders the same color.
const PALETTE = ['accent', 'primary', 'success', 'warning', 'info'] as const;

function hashSeed(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = ((h << 5) - h + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function initialsFor(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}

export function PlaceholderAvatar({
  seed,
  name,
  size = 64,
}: {
  seed: string;
  name: string;
  size?: number;
}) {
  const color = PALETTE[hashSeed(seed) % PALETTE.length] ?? 'accent';
  return (
    <Avatar
      style={{ width: size, height: size }}
      // @ts-expect-error — HeroUI accepts these palette names but the upstream
      // type was generated narrowly; we want the dynamic value.
      color={color}
      variant="soft"
    >
      <Avatar.Fallback className="text-base font-semibold">
        {initialsFor(name)}
      </Avatar.Fallback>
    </Avatar>
  );
}
