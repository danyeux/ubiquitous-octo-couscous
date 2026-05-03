// Error taxonomy for Places + onboarding API routes.
//
// Mirrors the scan-flow pattern (apps/mobile/lib/scan-errors.ts) — a Record<>
// over the union forces compile-time exhaustiveness, so adding a code without
// adding a row is a type error.

import { NextResponse } from 'next/server';

export type PlacesErrorCode =
  | 'UNAUTHORIZED'
  | 'RATE_LIMITED'
  | 'INVALID_REQUEST'
  | 'PLACE_NOT_FOUND'
  | 'PLACE_INVALID'
  | 'COUNTRY_UNSUPPORTED'
  | 'CITY_UNSUPPORTED'
  | 'CITY_LOOKUP_FAILED'
  | 'PLACE_ALREADY_CLAIMED'
  | 'BUSINESS_EXISTS'
  | 'PHOTO_NOT_FOUND'
  | 'UPSTREAM_UNAVAILABLE'
  | 'INTERNAL_ERROR';

interface PlacesErrorInfo {
  status: number;
  i18nKey: string;
}

const CODE_TO_INFO: Record<PlacesErrorCode, PlacesErrorInfo> = {
  UNAUTHORIZED:          { status: 401, i18nKey: 'onboarding.places.errors.unauthorized' },
  RATE_LIMITED:          { status: 429, i18nKey: 'onboarding.places.errors.rateLimited' },
  INVALID_REQUEST:       { status: 400, i18nKey: 'onboarding.places.errors.invalidRequest' },
  PLACE_NOT_FOUND:       { status: 404, i18nKey: 'onboarding.places.errors.placeNotFound' },
  PLACE_INVALID:         { status: 400, i18nKey: 'onboarding.places.errors.placeInvalid' },
  COUNTRY_UNSUPPORTED:   { status: 422, i18nKey: 'onboarding.places.errors.countryUnsupported' },
  CITY_UNSUPPORTED:      { status: 422, i18nKey: 'onboarding.places.errors.cityUnsupported' },
  CITY_LOOKUP_FAILED:    { status: 503, i18nKey: 'onboarding.places.errors.cityLookupFailed' },
  PLACE_ALREADY_CLAIMED: { status: 409, i18nKey: 'onboarding.places.errors.placeAlreadyClaimed' },
  BUSINESS_EXISTS:       { status: 409, i18nKey: 'onboarding.places.errors.businessExists' },
  PHOTO_NOT_FOUND:       { status: 404, i18nKey: 'onboarding.places.errors.photoNotFound' },
  UPSTREAM_UNAVAILABLE:  { status: 503, i18nKey: 'onboarding.places.errors.upstreamUnavailable' },
  INTERNAL_ERROR:        { status: 500, i18nKey: 'onboarding.places.errors.internal' },
};

export function placesError(code: PlacesErrorCode, message?: string): NextResponse {
  const info = CODE_TO_INFO[code];
  return NextResponse.json(
    { error: message ?? code, code, i18nKey: info.i18nKey },
    { status: info.status },
  );
}

// Map a Postgres error from `complete_business_onboarding()` to a
// PlacesErrorCode. Postgres raises with ERRCODE + DETAIL — both surface on the
// PostgrestError.
export function mapPostgresError(err: { code?: string; details?: string | null; message?: string }): PlacesErrorCode {
  const detail = (err.details ?? '').toUpperCase();
  if (err.code === '42501') return 'UNAUTHORIZED';
  if (err.code === '22023') return 'INVALID_REQUEST';
  if (err.code === 'P0001' && detail.includes('CITY_UNSUPPORTED')) return 'CITY_UNSUPPORTED';
  if (err.code === '23505') {
    if (detail.includes('PLACE_ALREADY_CLAIMED')) return 'PLACE_ALREADY_CLAIMED';
    // Fallback inspection of the message — supabase-js sometimes drops `details`
    const msg = (err.message ?? '').toLowerCase();
    if (msg.includes('owner_id')) return 'BUSINESS_EXISTS';
    if (msg.includes('google_place_id')) return 'PLACE_ALREADY_CLAIMED';
    return 'BUSINESS_EXISTS';
  }
  return 'INTERNAL_ERROR';
}
