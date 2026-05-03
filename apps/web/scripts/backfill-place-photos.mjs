// One-shot backfill: download Google Place photos for every location/business
// that has a google_place_resource_name but no cached photo_url, upload to
// Supabase Storage, and write the public URL back to the row.
//
// Usage (from repo root or apps/web — script auto-resolves apps/web/.env.local):
//   node apps/web/scripts/backfill-place-photos.mjs
//
// Idempotent: rows with photo_url already set are skipped. Safe to re-run.

import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ENV_PATH = resolve(__dirname, '..', '.env.local');

if (!existsSync(ENV_PATH)) {
  console.error(`[backfill] missing ${ENV_PATH}`);
  process.exit(1);
}
for (const line of readFileSync(ENV_PATH, 'utf8').split('\n')) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const eq = trimmed.indexOf('=');
  if (eq === -1) continue;
  const key = trimmed.slice(0, eq).trim();
  const value = trimmed.slice(eq + 1).trim();
  if (!process.env[key]) process.env[key] = value;
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GOOGLE_KEY = process.env.GOOGLE_PLACES_API_KEY;

for (const [name, value] of [
  ['NEXT_PUBLIC_SUPABASE_URL', SUPABASE_URL],
  ['SUPABASE_SERVICE_ROLE_KEY', SERVICE_KEY],
  ['GOOGLE_PLACES_API_KEY', GOOGLE_KEY],
]) {
  if (!value) {
    console.error(`[backfill] missing env: ${name}`);
    process.exit(1);
  }
}

const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const BUCKET = 'business-photos';
const SIZE = 800;

async function downloadGooglePhoto(photoResource) {
  const url = `https://places.googleapis.com/v1/${photoResource}/media`
    + `?maxWidthPx=${SIZE}&maxHeightPx=${SIZE}`
    + `&key=${encodeURIComponent(GOOGLE_KEY)}`;
  const response = await fetch(url, { redirect: 'follow' });
  if (!response.ok) {
    throw new Error(`google photo ${response.status}`);
  }
  const contentType = response.headers.get('content-type') ?? 'image/jpeg';
  const bytes = new Uint8Array(await response.arrayBuffer());
  return { bytes, contentType };
}

async function cachePhoto({ placeId, photoResource }) {
  const { bytes, contentType } = await downloadGooglePhoto(photoResource);
  const path = `places/${placeId}.jpg`;
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType, upsert: true, cacheControl: '31536000' });
  if (uploadError) throw uploadError;
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

async function backfillLocations() {
  const { data, error } = await supabase
    .from('business_locations')
    .select('id, google_place_id, google_place_resource_name')
    .is('photo_url', null)
    .not('google_place_resource_name', 'is', null);
  if (error) throw error;
  if (!data?.length) {
    console.log('[backfill] business_locations: nothing to do');
    return;
  }
  for (const row of data) {
    try {
      const publicUrl = await cachePhoto({
        placeId: row.google_place_id,
        photoResource: row.google_place_resource_name,
      });
      const { error: updateError } = await supabase
        .from('business_locations')
        .update({ photo_url: publicUrl, photo_cached_at: new Date().toISOString() })
        .eq('id', row.id);
      if (updateError) throw updateError;
      console.log(`[backfill] location ${row.id} -> ${publicUrl}`);
    } catch (err) {
      console.error(`[backfill] location ${row.id} FAILED:`, err.message ?? err);
    }
  }
}

async function backfillBusinessAvatars() {
  const { data, error } = await supabase
    .from('businesses')
    .select(`
      id,
      avatar_google_place_id,
      avatar_source,
      avatar_url,
      business_locations (google_place_id, google_place_resource_name)
    `)
    .eq('avatar_source', 'google_place')
    .is('avatar_url', null);
  if (error) throw error;
  if (!data?.length) {
    console.log('[backfill] businesses: nothing to do');
    return;
  }
  for (const row of data) {
    try {
      const match = row.business_locations.find(
        (loc) => loc.google_place_id === row.avatar_google_place_id,
      );
      if (!match?.google_place_resource_name) {
        console.log(`[backfill] business ${row.id}: no matching location resource — skip`);
        continue;
      }
      const publicUrl = await cachePhoto({
        placeId: row.avatar_google_place_id,
        photoResource: match.google_place_resource_name,
      });
      const { error: updateError } = await supabase
        .from('businesses')
        .update({ avatar_url: publicUrl, avatar_cached_at: new Date().toISOString() })
        .eq('id', row.id);
      if (updateError) throw updateError;
      console.log(`[backfill] business ${row.id} -> ${publicUrl}`);
    } catch (err) {
      console.error(`[backfill] business ${row.id} FAILED:`, err.message ?? err);
    }
  }
}

await backfillLocations();
await backfillBusinessAvatars();
console.log('[backfill] done');
