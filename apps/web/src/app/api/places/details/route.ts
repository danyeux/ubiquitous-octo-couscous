import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import {
  bindSessionToken,
  fetchPlaceDetails,
  normalizePlace,
  PlaceInvalidError,
  PlaceNotFoundError,
  UpstreamError,
} from '@/lib/places/client';
import { placesError } from '@/lib/places/errors';
import { checkRateLimit } from '@/lib/places/rate-limit';
import { recordPlacesSeen } from '@/lib/places/session-store';
import { PLACE_ID_RE, SESSION_TOKEN_RE } from '@/lib/places/types';

const SUPPORTED_COUNTRIES = new Set(['CZ']);

type CityResolution = {
  city_id?: string | null;
  city_name?: string | null;
  city_slug?: string | null;
  matched_source?: string | null;
  matched_input?: string | null;
};

export async function POST(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return placesError('UNAUTHORIZED');

  const rl = await checkRateLimit({
    key: `places:details:${user.id}`,
    maxRequests: 30,
    windowSeconds: 60,
  });
  if (!rl.allowed) return placesError('RATE_LIMITED');

  let body: { place_id?: unknown; session_token?: unknown };
  try {
    body = await request.json();
  } catch {
    return placesError('INVALID_REQUEST');
  }

  const placeId = typeof body.place_id === 'string' ? body.place_id : '';
  if (!PLACE_ID_RE.test(placeId)) return placesError('INVALID_REQUEST');

  const sessionToken = typeof body.session_token === 'string' ? body.session_token : '';
  if (!SESSION_TOKEN_RE.test(sessionToken)) return placesError('INVALID_REQUEST');

  const boundToken = bindSessionToken(user.id, sessionToken);

  let rawPlace;
  try {
    rawPlace = await fetchPlaceDetails({ placeId, sessionToken: boundToken });
  } catch (err) {
    if (err instanceof PlaceNotFoundError) return placesError('PLACE_NOT_FOUND');
    if (err instanceof UpstreamError) {
      console.error('[places/details] upstream error', err.endpoint, err.status);
      return placesError('UPSTREAM_UNAVAILABLE');
    }
    console.error('[places/details] internal error', err);
    return placesError('INTERNAL_ERROR');
  }

  let normalized;
  try {
    normalized = normalizePlace(rawPlace.raw);
  } catch (err) {
    if (err instanceof PlaceInvalidError) return placesError('PLACE_INVALID');
    console.error('[places/details] normalization error', err);
    return placesError('INTERNAL_ERROR');
  }

  if (!SUPPORTED_COUNTRIES.has(normalized.country_code)) {
    recordPlacesSeen(user.id, [normalized.place_id]);
    return NextResponse.json({
      place: {
        ...normalized,
        city_id: null,
        city_name: null,
        city_status: 'country_unsupported',
      },
    });
  }

  // Resolve city explicitly. A NULL city_id means a real unsupported city; an
  // RPC error means the lookup infrastructure is unavailable/misconfigured and
  // must not be collapsed into a user-facing unsupported-city warning.
  const { data: resolution, error: cityError } = await supabase.rpc('resolve_city_for_place', {
    p_country_code: normalized.country_code,
    p_locality: normalized.locality,
    p_postal_town: normalized.postal_town,
    p_admin_area_level_2: normalized.admin_area_level_2,
  });

  if (cityError) {
    console.error('[places/details] city lookup failed', {
      code: cityError.code,
      place_id: normalized.place_id,
      country_code: normalized.country_code,
      locality: normalized.locality,
      postal_town: normalized.postal_town,
      admin_area_level_2: normalized.admin_area_level_2,
    });
    return placesError('CITY_LOOKUP_FAILED');
  }

  const cityResolution = (resolution ?? {}) as CityResolution;
  const cityId = typeof cityResolution.city_id === 'string' ? cityResolution.city_id : null;
  const cityName = typeof cityResolution.city_name === 'string' ? cityResolution.city_name : null;

  recordPlacesSeen(user.id, [normalized.place_id]);

  return NextResponse.json({
    place: {
      ...normalized,
      city_id: cityId,
      city_name: cityName,
      city_status: cityId ? 'supported' : 'city_unsupported',
    },
  });
}
