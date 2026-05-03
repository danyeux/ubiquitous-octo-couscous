import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchPhotoStream } from './client';

const PLACE_PHOTO_BUCKET = 'business-photos';
const BUSINESS_LOGO_BUCKET = 'business-logos';
const SIZE = 800;

export class PlacePhotoCacheError extends Error {
  constructor(
    public readonly stage: 'fetch' | 'upload' | 'public_url',
    cause: unknown,
  ) {
    super(`place photo cache: ${stage} failed: ${String(cause)}`);
  }
}

interface FetchedPhoto {
  bytes: Uint8Array;
  contentType: string;
}

/**
 * One Google fetch, reused across both Storage destinations. Caller must hand
 * a service-role-bypassed client (see `createAdminClient()`).
 */
async function fetchPlacePhotoBuffer(photoResource: string): Promise<FetchedPhoto> {
  let stream: { body: ReadableStream<Uint8Array>; contentType: string };
  try {
    stream = await fetchPhotoStream({ photoResource, size: SIZE });
  } catch (err) {
    throw new PlacePhotoCacheError('fetch', err);
  }
  const bytes = new Uint8Array(await new Response(stream.body).arrayBuffer());
  return { bytes, contentType: stream.contentType };
}

async function uploadAndPublicUrl(
  supabase: SupabaseClient,
  bucket: string,
  path: string,
  photo: FetchedPhoto,
  cacheControl: string,
): Promise<{ publicUrl: string; path: string }> {
  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(path, photo.bytes, {
      contentType: photo.contentType,
      upsert: true,
      cacheControl,
    });
  if (uploadError) throw new PlacePhotoCacheError('upload', uploadError);

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  if (!data?.publicUrl) {
    throw new PlacePhotoCacheError('public_url', 'getPublicUrl returned empty');
  }
  return { publicUrl: data.publicUrl, path };
}

/**
 * Cache a Google Place photo to the `business-photos` bucket as the per-location
 * photo. Idempotent — same place_id always writes the same path.
 */
export async function cacheGooglePlacePhoto(opts: {
  supabase: SupabaseClient;
  placeId: string;
  photoResource: string;
  /** Pre-fetched bytes; pass these when seeding multiple destinations from one Google fetch. */
  photo?: FetchedPhoto;
}): Promise<{ publicUrl: string; path: string }> {
  const photo = opts.photo ?? (await fetchPlacePhotoBuffer(opts.photoResource));
  return uploadAndPublicUrl(
    opts.supabase,
    PLACE_PHOTO_BUCKET,
    `places/${opts.placeId}.jpg`,
    photo,
    '31536000', // 1 year — locations rarely change Google photos
  );
}

/**
 * Seed the business's logo from the same Google Place photo. Stored under
 * `business-logos/{business_id}/logo` so the URL stays stable across owner
 * replaces (`upsert: true`). Short cache so a custom-logo upload propagates
 * quickly.
 */
export async function seedBusinessLogoFromPlace(opts: {
  supabase: SupabaseClient;
  businessId: string;
  photoResource: string;
  /** Pre-fetched bytes; pass these when seeding multiple destinations from one Google fetch. */
  photo?: FetchedPhoto;
}): Promise<{ publicUrl: string; path: string }> {
  const photo = opts.photo ?? (await fetchPlacePhotoBuffer(opts.photoResource));
  return uploadAndPublicUrl(
    opts.supabase,
    BUSINESS_LOGO_BUCKET,
    `${opts.businessId}/logo`,
    photo,
    '60', // 1 min — owner replaces should propagate quickly
  );
}

/**
 * Convenience: fetch the Google photo once and seed BOTH the location cache
 * and the business logo from the same buffer. Used by the onboarding API
 * route. Returns both public URLs so the caller can update the rows.
 */
export async function seedLocationAndBusinessLogo(opts: {
  supabase: SupabaseClient;
  placeId: string;
  businessId: string;
  photoResource: string;
}): Promise<{ locationPhotoUrl: string; logoUrl: string }> {
  const photo = await fetchPlacePhotoBuffer(opts.photoResource);
  const [{ publicUrl: locationPhotoUrl }, { publicUrl: logoUrl }] = await Promise.all([
    cacheGooglePlacePhoto({ supabase: opts.supabase, placeId: opts.placeId, photoResource: opts.photoResource, photo }),
    seedBusinessLogoFromPlace({ supabase: opts.supabase, businessId: opts.businessId, photoResource: opts.photoResource, photo }),
  ]);
  return { locationPhotoUrl, logoUrl };
}
