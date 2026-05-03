// Idempotent backfill: download Google Place photos for every location/
// business that has a google_place_resource_name but is missing the cached
// asset, upload to the appropriate Supabase Storage bucket, and write the
// public URL back to the row.
//
// Usage (from repo root or apps/web — script auto-resolves apps/web/.env.local):
//   node apps/web/scripts/backfill-place-photos.mjs
//
// Two destinations, both safe to re-run:
//   - business_locations.photo_url      → bucket `business-photos`, path `places/{place_id}.jpg`
//   - businesses.logo_url               → bucket `business-logos`,  path `{business_id}/logo`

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

const PLACE_PHOTO_BUCKET = 'business-photos';
const BUSINESS_LOGO_BUCKET = 'business-logos';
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

async function uploadAndPublicUrl({ bucket, path, bytes, contentType, cacheControl }) {
  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(path, bytes, { contentType, upsert: true, cacheControl });
  if (uploadError) throw uploadError;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

async function cacheLocationPhoto({ placeId, photoResource }) {
  const { bytes, contentType } = await downloadGooglePhoto(photoResource);
  return uploadAndPublicUrl({
    bucket: PLACE_PHOTO_BUCKET,
    path: `places/${placeId}.jpg`,
    bytes,
    contentType,
    cacheControl: '31536000',
  });
}

async function seedBusinessLogo({ businessId, photoResource }) {
  const { bytes, contentType } = await downloadGooglePhoto(photoResource);
  return uploadAndPublicUrl({
    bucket: BUSINESS_LOGO_BUCKET,
    path: `${businessId}/logo`,
    bytes,
    contentType,
    cacheControl: '60',
  });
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
      const publicUrl = await cacheLocationPhoto({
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

async function backfillBusinessLogos() {
  // Pick the first published, map-ready location of each business as the
  // photo source for the logo seed. This mirrors what the onboarding API
  // route does on the happy path; the script is the retro-tool for any
  // business whose onboarding-time seed missed (e.g. test users created
  // before Phase 2).
  const { data, error } = await supabase
    .from('businesses')
    .select(`
      id,
      logo_url,
      business_locations!inner (google_place_id, google_place_resource_name, status, geo_point)
    `)
    .is('logo_url', null);
  if (error) throw error;
  if (!data?.length) {
    console.log('[backfill] businesses: nothing to do');
    return;
  }
  for (const row of data) {
    try {
      const match = (row.business_locations ?? []).find(
        (loc) =>
          loc.status === 'published'
          && loc.geo_point != null
          && typeof loc.google_place_resource_name === 'string'
          && loc.google_place_resource_name.length > 0,
      );
      if (!match) {
        console.log(`[backfill] business ${row.id}: no published location with a Google photo resource — skip`);
        continue;
      }
      const publicUrl = await seedBusinessLogo({
        businessId: row.id,
        photoResource: match.google_place_resource_name,
      });
      const { error: updateError } = await supabase
        .from('businesses')
        .update({ logo_url: publicUrl })
        .eq('id', row.id);
      if (updateError) throw updateError;
      console.log(`[backfill] business ${row.id} -> ${publicUrl}`);
    } catch (err) {
      console.error(`[backfill] business ${row.id} FAILED:`, err.message ?? err);
    }
  }
}

await backfillLocations();
await backfillBusinessLogos();
console.log('[backfill] done');
