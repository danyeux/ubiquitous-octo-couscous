import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createServerClient } from '@/lib/supabase/server';
import {
  bindSessionToken,
  fetchPlaceDetails,
  normalizePlace,
  PlaceInvalidError,
  PlaceNotFoundError,
  UpstreamError,
} from '@/lib/places/client';
import { mapPostgresError, placesError } from '@/lib/places/errors';
import { checkRateLimit } from '@/lib/places/rate-limit';
import { generateBusinessSlug } from '@/lib/places/slug';
import { seedLocationAndBusinessLogo } from '@/lib/places/storage';
import { PLACE_ID_RE, SESSION_TOKEN_RE } from '@/lib/places/types';

const MAX_BUSINESS_NAME = 80;

// Hard-coded for the MVP — we only support Czech onboarding right now.
// When we expand beyond CZ, derive timezone via Google's Time Zone API or a
// coords-to-tz lookup table.
const COUNTRY_TIMEZONES: Record<string, string> = {
  CZ: 'Europe/Prague',
};
const COUNTRY_CURRENCIES: Record<string, string> = {
  CZ: 'CZK',
};

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return placesError('UNAUTHORIZED');

  const rl = await checkRateLimit({
    key: `onboarding:complete:${user.id}`,
    maxRequests: 5,
    windowSeconds: 60,
  });
  if (!rl.allowed) return placesError('RATE_LIMITED');

  let body: {
    place_id?: unknown;
    session_token?: unknown;
    business_name_override?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return placesError('INVALID_REQUEST');
  }

  const placeId = typeof body.place_id === 'string' ? body.place_id : '';
  if (!PLACE_ID_RE.test(placeId)) return placesError('INVALID_REQUEST');

  const sessionToken = typeof body.session_token === 'string' ? body.session_token : '';
  if (!SESSION_TOKEN_RE.test(sessionToken)) return placesError('INVALID_REQUEST');

  const businessNameOverride = typeof body.business_name_override === 'string'
    ? body.business_name_override.trim().slice(0, MAX_BUSINESS_NAME)
    : null;

  const boundToken = bindSessionToken(user.id, sessionToken);

  // Re-fetch Place Details server-side. Never trust the client's address/coords.
  let rawPlace;
  try {
    rawPlace = await fetchPlaceDetails({ placeId, sessionToken: boundToken });
  } catch (err) {
    if (err instanceof PlaceNotFoundError) return placesError('PLACE_NOT_FOUND');
    if (err instanceof UpstreamError) {
      console.error('[onboarding/complete] upstream error', err.endpoint, err.status);
      return placesError('UPSTREAM_UNAVAILABLE');
    }
    console.error('[onboarding/complete] details fetch error', err);
    return placesError('INTERNAL_ERROR');
  }

  let normalized;
  try {
    normalized = normalizePlace(rawPlace.raw);
  } catch (err) {
    if (err instanceof PlaceInvalidError) return placesError('PLACE_INVALID');
    console.error('[onboarding/complete] normalization error', err);
    return placesError('INTERNAL_ERROR');
  }

  const country = normalized.country_code;
  const timezone = COUNTRY_TIMEZONES[country];
  const currency = COUNTRY_CURRENCIES[country];
  if (!timezone || !currency) {
    return placesError('COUNTRY_UNSUPPORTED');
  }

  const businessName = businessNameOverride && businessNameOverride.length > 0
    ? businessNameOverride
    : normalized.display_name;
  if (!businessName) return placesError('INVALID_REQUEST');

  const slug = generateBusinessSlug(businessName);

  const { data: businessId, error } = await supabase.rpc('complete_business_onboarding', {
    p_business_name: businessName,
    p_slug: slug,
    p_country: country,
    p_currency: currency,
    p_timezone: timezone,
    p_google_place_id: normalized.place_id,
    p_google_place_resource_name: normalized.photo_resource_name ?? null,
    p_google_place_display_name: normalized.display_name,
    p_google_maps_uri: normalized.google_maps_uri,
    p_address_line1: normalized.address_line1,
    p_address_line2: null,
    p_postal_code: normalized.postal_code,
    p_region: normalized.region,
    p_locality: normalized.locality,
    p_postal_town: normalized.postal_town,
    p_admin_area_level_2: normalized.admin_area_level_2,
    p_formatted_address: normalized.formatted_address,
    p_lat: normalized.lat,
    p_lng: normalized.lng,
  });

  if (error) {
    const code = mapPostgresError(error);
    if (code === 'INTERNAL_ERROR') {
      console.error('[onboarding/complete] rpc error', error);
    }
    return placesError(code);
  }

  // Persist the Google place photo to Supabase Storage in two places: the
  // per-location cache (`business-photos/places/{placeId}.jpg`) and the
  // business's logo slot (`business-logos/{businessId}/logo`). Single Google
  // fetch reused for both. Failure here must NOT fail onboarding — owner can
  // upload a custom logo from Settings; backfill script repairs as needed.
  if (normalized.photo_resource_name && typeof businessId === 'string') {
    try {
      const admin = createAdminClient();
      const { locationPhotoUrl, logoUrl } = await seedLocationAndBusinessLogo({
        supabase: admin,
        placeId: normalized.place_id,
        businessId,
        photoResource: normalized.photo_resource_name,
      });
      const cachedAt = new Date().toISOString();

      await admin
        .from('business_locations')
        .update({ photo_url: locationPhotoUrl, photo_cached_at: cachedAt })
        .eq('business_id', businessId)
        .eq('google_place_id', normalized.place_id);

      await admin
        .from('businesses')
        .update({ logo_url: logoUrl })
        .eq('id', businessId);
    } catch (cacheErr) {
      console.error('[onboarding/complete] photo seed failed', cacheErr);
    }
  }

  return NextResponse.json({ business_id: businessId, place_id: normalized.place_id });
}
