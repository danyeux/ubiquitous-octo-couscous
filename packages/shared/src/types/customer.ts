import type { Profile, CustomerCard, LoyaltyProgram } from './database';

export type CustomerProfile = Profile & {
  total_cards: number;
  total_rewards: number;
};

export type CustomerCardWithProgram = CustomerCard & {
  program: LoyaltyProgram;
  business_name: string;
  business_logo_url: string | null;
};

export type StampCollection = {
  card_id: string;
  program_id: string;
  stamps_collected: number;
  target_stamps: number;
  progress_percentage: number;
  reward_available: boolean;
};
