import { NextRequest } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import {
  fetchPhotoStream,
  PlaceNotFoundError,
  UpstreamError,
} from '@/lib/places/client';
import { placesError } from '@/lib/places/errors';
import { checkRateLimit } from '@/lib/places/rate-limit';
import { wasRecentlySeen } from '@/lib/places/session-store';
import { PHOTO_RESOURCE_RE, PHOTO_SIZES, PLACE_ID_RE } from '@/lib/places/types';

export async function GET(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return placesError('UNAUTHORIZED');

  const rl = await checkRateLimit({
    key: `places:photo:${user.id}`,
    maxRequests: 60,
    windowSeconds: 60,
  });
  if (!rl.allowed) return placesError('RATE_LIMITED');

  const placeId = request.nextUrl.searchParams.get('place_id') ?? '';
  const photoResource = request.nextUrl.searchParams.get('photo_resource') ?? '';
  const sizeRaw = request.nextUrl.searchParams.get('size') ?? '';

  if (!PLACE_ID_RE.test(placeId)) return placesError('INVALID_REQUEST');
  if (!PHOTO_RESOURCE_RE.test(photoResource)) return placesError('INVALID_REQUEST');
  // Photo resource path must contain the same place_id (defense against
  // mismatched/forged combos).
  if (!photoResource.startsWith(`places/${placeId}/`)) {
    return placesError('INVALID_REQUEST');
  }
  const size = Number(sizeRaw);
  if (!PHOTO_SIZES.includes(size as (typeof PHOTO_SIZES)[number])) {
    return placesError('INVALID_REQUEST');
  }

  // Authorization scope: the place_id must either be currently attached to
  // one of this user's business_locations, OR have been seen by this user via
  // autocomplete/details within the last 30 minutes.
  const ownsPlace = await placeOwnedByUser(supabase, user.id, placeId);
  if (!ownsPlace && !wasRecentlySeen(user.id, placeId)) {
    return placesError('UNAUTHORIZED');
  }

  let stream;
  try {
    stream = await fetchPhotoStream({ photoResource, size });
  } catch (err) {
    if (err instanceof PlaceNotFoundError) return placesError('PHOTO_NOT_FOUND');
    if (err instanceof UpstreamError) {
      console.error('[places/photo] upstream error', err.status);
      return placesError('UPSTREAM_UNAVAILABLE');
    }
    console.error('[places/photo] internal error', err);
    return placesError('INTERNAL_ERROR');
  }

  return new Response(stream.body, {
    status: 200,
    headers: {
      'Content-Type': stream.contentType,
      // The (place_id, photo_resource, size) tuple is content-addressable —
      // photo_resource is Google's stable identifier — so we cache aggressively
      // for a year. `private` (not `public`) is intentional: this endpoint is
      // per-user authorized (see the ownsPlace + wasRecentlySeen gate above),
      // so a shared/CDN cache must NOT be allowed to serve user A's response
      // to user B and bypass that gate. The browser cache is fine, since each
      // browser is one user.
      'Cache-Control': 'private, max-age=31536000, immutable',
    },
  });
}

async function placeOwnedByUser(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
  userId: string,
  placeId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from('business_locations')
    .select('id, businesses!inner(owner_id)')
    .eq('google_place_id', placeId)
    .eq('businesses.owner_id', userId)
    .neq('status', 'archived')
    .limit(1)
    .maybeSingle();
  return data != null;
}
