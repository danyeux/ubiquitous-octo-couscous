// Server-side Google Places (New) HTTP client.
//
// All traffic to Google flows through this module. The browser never sees the
// API key, never connects to maps.googleapis.com, and never sees a CDN URL —
// photos are streamed back through /api/places/photo.

import 'server-only';
import { createHash } from 'crypto';
import type { NormalizedPlace, NormalizedSuggestion } from './types';

const PLACES_BASE = 'https://places.googleapis.com/v1';

// Session tokens are bound to the user — two users sharing a token would
// corrupt billing + cache. SHA-256 of (user_id || raw_token) produces a stable
// 36-char identifier (UUID-shaped) that Google accepts.
export function bindSessionToken(userId: string, rawToken: string): string {
  const hash = createHash('sha256').update(`${userId}:${rawToken}`).digest('hex');
  return hash.slice(0, 32);
}

function apiKey(): string {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) throw new Error('GOOGLE_PLACES_API_KEY is not configured');
  return key;
}

interface GooglePrediction {
  placePrediction?: {
    placeId: string;
    text?: { text?: string };
    structuredFormat?: {
      mainText?: { text?: string };
      secondaryText?: { text?: string };
    };
  };
}

interface AutocompleteResult {
  suggestions: GooglePrediction[];
}

export async function autocompletePlaces(opts: {
  input: string;
  sessionToken: string;
}): Promise<NormalizedSuggestion[]> {
  const body = {
    input: opts.input,
    sessionToken: opts.sessionToken,
    includedRegionCodes: ['cz'],
    languageCode: 'cs',
    regionCode: 'CZ',
  };

  const response = await fetch(`${PLACES_BASE}/places:autocomplete`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey(),
      'X-Goog-FieldMask':
        'suggestions.placePrediction.placeId,' +
        'suggestions.placePrediction.text,' +
        'suggestions.placePrediction.structuredFormat',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new UpstreamError('autocomplete', response.status);
  }

  const data = (await response.json()) as AutocompleteResult;
  const suggestions = (data.suggestions ?? [])
    .map((s): NormalizedSuggestion | null => {
      const p = s.placePrediction;
      if (!p?.placeId) return null;
      return {
        place_id: p.placeId,
        primary_text: p.structuredFormat?.mainText?.text ?? p.text?.text ?? '',
        secondary_text: p.structuredFormat?.secondaryText?.text ?? '',
      };
    })
    .filter((s): s is NormalizedSuggestion => s !== null);

  return suggestions;
}

interface GoogleAddressComponent {
  longText?: string;
  shortText?: string;
  types?: string[];
}

interface GooglePlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  addressComponents?: GoogleAddressComponent[];
  location?: { latitude?: number; longitude?: number };
  photos?: Array<{ name?: string }>;
  types?: string[];
  googleMapsUri?: string;
}

const ESTABLISHMENT_TYPES = new Set([
  'establishment',
  'point_of_interest',
  'store',
  'food',
  'restaurant',
  'cafe',
  'bar',
  'shopping_mall',
  'tourist_attraction',
  'lodging',
  'gym',
  'health',
  'spa',
  'beauty_salon',
  'hair_care',
  'book_store',
  'clothing_store',
  'florist',
]);

const NON_ESTABLISHMENT_TYPES = new Set([
  'route',
  'locality',
  'sublocality',
  'political',
  'administrative_area_level_1',
  'administrative_area_level_2',
  'administrative_area_level_3',
  'country',
  'postal_code',
]);

export class UpstreamError extends Error {
  constructor(
    public readonly endpoint: string,
    public readonly status: number,
  ) {
    super(`Google ${endpoint} returned ${status}`);
  }
}

export class PlaceNotFoundError extends Error {
  constructor(public readonly placeId: string) {
    super(`Place not found: ${placeId}`);
  }
}

export class PlaceInvalidError extends Error {
  constructor(
    public readonly placeId: string,
    public readonly reason: string,
  ) {
    super(`Place invalid: ${placeId} (${reason})`);
  }
}

interface RawPlace {
  raw: GooglePlace;
}

export async function fetchPlaceDetails(opts: {
  placeId: string;
  sessionToken: string;
}): Promise<RawPlace> {
  const response = await fetch(
    `${PLACES_BASE}/places/${encodeURIComponent(opts.placeId)}?sessionToken=${encodeURIComponent(opts.sessionToken)}`,
    {
      headers: {
        'X-Goog-Api-Key': apiKey(),
        'X-Goog-FieldMask':
          'id,displayName,formattedAddress,addressComponents,location,photos,types,googleMapsUri',
        'Accept-Language': 'cs',
      },
    },
  );

  if (response.status === 404) throw new PlaceNotFoundError(opts.placeId);
  if (!response.ok) throw new UpstreamError('details', response.status);

  const raw = (await response.json()) as GooglePlace;
  return { raw };
}

// Validate + normalize a Google Place into the shape we store. Throws
// PlaceInvalidError for service-area-only places, missing coords, or types
// indicating the result is not an actual business.
export function normalizePlace(raw: GooglePlace): Omit<NormalizedPlace, 'city_id' | 'city_name' | 'city_status'> {
  if (!raw.id) throw new PlaceInvalidError('?', 'missing id');

  const lat = raw.location?.latitude;
  const lng = raw.location?.longitude;
  if (lat == null || lng == null) {
    throw new PlaceInvalidError(raw.id, 'missing location');
  }

  const types = raw.types ?? [];
  const hasEstablishment = types.some((t) => ESTABLISHMENT_TYPES.has(t));
  const onlyAdministrative = types.length > 0
    && !hasEstablishment
    && types.every((t) => NON_ESTABLISHMENT_TYPES.has(t));
  if (onlyAdministrative) {
    throw new PlaceInvalidError(raw.id, 'not an establishment');
  }

  const components = raw.addressComponents ?? [];
  function findLong(type: string): string | null {
    const c = components.find((c) => c.types?.includes(type));
    return c?.longText ?? c?.shortText ?? null;
  }
  function findShort(type: string): string | null {
    const c = components.find((c) => c.types?.includes(type));
    return c?.shortText ?? c?.longText ?? null;
  }

  const countryCode = findShort('country');
  if (!countryCode || countryCode.length !== 2) {
    throw new PlaceInvalidError(raw.id, 'missing country');
  }

  const streetNumber = findLong('street_number');
  const route = findLong('route');
  const addressLine1 = [route, streetNumber].filter(Boolean).join(' ').trim()
    || (raw.formattedAddress ?? '').split(',')[0]?.trim()
    || '';
  if (!addressLine1) throw new PlaceInvalidError(raw.id, 'missing street address');

  return {
    place_id: raw.id,
    display_name: raw.displayName?.text ?? '',
    formatted_address: raw.formattedAddress ?? '',
    google_maps_uri: raw.googleMapsUri ?? null,
    address_line1: addressLine1,
    postal_code: findLong('postal_code'),
    region: findLong('administrative_area_level_1'),
    country_code: countryCode.toUpperCase(),
    locality: findLong('locality'),
    postal_town: findLong('postal_town'),
    admin_area_level_2: findLong('administrative_area_level_2'),
    lat,
    lng,
    photo_resource_name: raw.photos?.[0]?.name ?? null,
  };
}

// Stream a place photo through the server. The caller owns auth + rate
// limiting; this just talks to Google.
//
// Places API (New) photo endpoint:
//   GET https://places.googleapis.com/v1/{photoResource}/media?maxHeightPx=...
// returns a 302 to lh3.googleusercontent.com. We follow the redirect on the
// server and stream the bytes, so the browser never sees the CDN URL.
export async function fetchPhotoStream(opts: {
  photoResource: string;
  size: number;
}): Promise<{ body: ReadableStream<Uint8Array>; contentType: string }> {
  const url = `${PLACES_BASE}/${opts.photoResource}/media`
    + `?maxWidthPx=${opts.size}&maxHeightPx=${opts.size}`
    + `&key=${encodeURIComponent(apiKey())}`
    + '&skipHttpRedirect=false';
  // skipHttpRedirect=false is the default (returns 302); we still set it for
  // clarity. fetch() auto-follows redirects on the server.
  const response = await fetch(url, { redirect: 'follow' });

  if (response.status === 404) {
    throw new PlaceNotFoundError(opts.photoResource);
  }
  if (!response.ok || !response.body) {
    throw new UpstreamError('photo', response.status);
  }

  const contentType = response.headers.get('content-type') ?? 'image/jpeg';
  return { body: response.body, contentType };
}

// Helper for callers that need the raw (non-normalized) place — primarily the
// onboarding-complete route, which re-fetches Place Details server-side and
// needs every field for storage.
export type { GooglePlace };
