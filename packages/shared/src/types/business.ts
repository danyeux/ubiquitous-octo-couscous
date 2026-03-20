import type { Business, LoyaltyProgram } from './database';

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
