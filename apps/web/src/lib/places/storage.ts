import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchPhotoStream } from './client';

const BUCKET = 'business-photos';
const SIZE = 800;

export class PlacePhotoCacheError extends Error {
  constructor(
    public readonly stage: 'fetch' | 'upload' | 'public_url',
    cause: unknown,
  ) {
    super(`cacheGooglePlacePhoto: ${stage} failed: ${String(cause)}`);
  }
}

// Download a Google Place photo once and persist to Supabase Storage.
// Idempotent — same place_id always writes the same path; upsert overwrites.
// Caller must pass a service-role-bypassed client (createAdminClient()).
export async function cacheGooglePlacePhoto(opts: {
  supabase: SupabaseClient;
  placeId: string;
  photoResource: string;
}): Promise<{ publicUrl: string; path: string }> {
  const { supabase, placeId, photoResource } = opts;
  const path = `places/${placeId}.jpg`;

  let stream: { body: ReadableStream<Uint8Array>; contentType: string };
  try {
    stream = await fetchPhotoStream({ photoResource, size: SIZE });
  } catch (err) {
    throw new PlacePhotoCacheError('fetch', err);
  }

  const bytes = new Uint8Array(await new Response(stream.body).arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, {
      contentType: stream.contentType,
      upsert: true,
      cacheControl: '31536000',
    });
  if (uploadError) throw new PlacePhotoCacheError('upload', uploadError);

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  if (!data?.publicUrl) {
    throw new PlacePhotoCacheError('public_url', 'getPublicUrl returned empty');
  }

  return { publicUrl: data.publicUrl, path };
}
