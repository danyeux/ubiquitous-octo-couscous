import type { Business, BusinessLocation, City, LoyaltyProgram } from './database';

export type CreateBusinessInput = {
  name: string;
  slug: string;
  description?: string;
  logo_url?: string;
  country_code: string;
  currency_code?: string;
};

export type UpdateBusinessInput = Partial<Omit<CreateBusinessInput, 'slug'>> & {
  slug?: string;
};

export type BusinessWithPrograms = Business & {
  programs: LoyaltyProgram[];
};

export type BusinessLocationWithCity = BusinessLocation & {
  city: City;
};

export type PublicExploreCity = {
  city_id: string;
  name: string;
  slug: string;
  country_code: string;
  region: string | null;
  available_businesses: number;
  center_lat: number | null;
  center_lng: number | null;
};

export type PublicExploreBusiness = {
  business_id: string;
  name: string;
  description: string | null;
  slug: string;
  /** Business identity image — renders in the mobile Explore list card avatar. */
  logo_url: string | null;
  program_id: string;
  program_type: 'stamps' | 'points';
  reward: string;
  stamp_target: number | null;
  card_theme: Record<string, unknown> | null;
  location_count: number;
  city_id: string;
  city_name: string;
  representative_location_id: string;
  representative_location_name: string | null;
  representative_address: string;
  representative_lat: number;
  representative_lng: number;
  distance_meters: number | null;
};

export type PublicBusinessLocation = {
  location_id: string;
  business_id: string;
  city_id: string;
  city_name: string;
  location_name: string | null;
  formatted_address: string;
  lat: number;
  lng: number;
  is_selected_city: boolean;
};
