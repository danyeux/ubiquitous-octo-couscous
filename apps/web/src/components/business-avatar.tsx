'use client';

import { useEffect, useState } from 'react';
import { PlaceholderAvatar } from './place-picker/PlaceholderAvatar';

/**
 * Business identity image. Renders `logo_url` when present, falls back to a
 * deterministic initials chip via `<PlaceholderAvatar>` when the logo is
 * null OR when the image fails to load.
 *
 * Single component used by the dashboard navbar/sidebar, the marketing nav,
 * the Settings logo preview, and any future business-identity surface so the
 * fallback logic stays in one place.
 */
export function BusinessAvatar({
  business,
  size = 32,
  /** Optional cache-buster — pass `business.updated_at` after a logo replace
   * so the browser refetches instead of serving the stale cached image. */
  version,
}: {
  business: { id: string; name: string; logo_url: string | null };
  size?: number;
  version?: string | null;
}) {
  const [errored, setErrored] = useState(false);

  // Reset the error flag whenever the URL or version changes — otherwise a
  // user who replaces a previously-broken logo with a working one would keep
  // seeing the initials fallback for the lifetime of the component.
  useEffect(() => {
    setErrored(false);
  }, [business.logo_url, version]);

  if (!business.logo_url || errored) {
    return <PlaceholderAvatar seed={business.id} name={business.name} size={size} />;
  }

  const src = version ? `${business.logo_url}?v=${encodeURIComponent(version)}` : business.logo_url;

  // Plain <img>: Storage URLs aren't on the Next/Image remote-pattern allowlist
  // and we don't want to fight that for a 32–80 px chip. Aspect-square,
  // contain-fit so non-square logos don't stretch.
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      className="rounded-md object-cover"
      style={{ width: size, height: size, flex: '0 0 auto' }}
      onError={() => setErrored(true)}
    />
  );
}
