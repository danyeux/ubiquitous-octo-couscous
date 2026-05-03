// Normalized place shapes used across the picker UI and the onboarding flow.
// Google's response shape (Places API New) is hidden from the client — the
// server returns this normalized form.

export interface NormalizedSuggestion {
  place_id: string;
  primary_text: string;
  secondary_text: string;
}

export type CityResolutionStatus = 'supported' | 'country_unsupported' | 'city_unsupported';

export interface NormalizedPlace {
  place_id: string;
  display_name: string;
  formatted_address: string;
  google_maps_uri: string | null;
  // Address parts split out for the RPC.
  address_line1: string;
  postal_code: string | null;
  region: string | null;
  country_code: string;
  locality: string | null;
  postal_town: string | null;
  admin_area_level_2: string | null;
  // Geometry — required; missing coords = PLACE_INVALID upstream.
  lat: number;
  lng: number;
  // First photo (resource name only — never store as a durable URL).
  photo_resource_name: string | null;
  // City resolution result, computed server-side.
  city_id: string | null;
  city_name: string | null;
  city_status: CityResolutionStatus;
}

// Shared regex for place_id validation. Used by every route that takes one.
export const PLACE_ID_RE = /^[A-Za-z0-9_-]{1,256}$/;

// Session token: any URL-safe string, 16..64 chars. Bound to user via SHA-256
// hash (user_id || token) before forwarding to Google.
export const SESSION_TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;

// Photo resource name: places/{placeId}/photos/{photoResource}
export const PHOTO_RESOURCE_RE = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;

export const PHOTO_SIZES = [96, 256, 512, 800] as const;
export type PhotoSize = (typeof PHOTO_SIZES)[number];
