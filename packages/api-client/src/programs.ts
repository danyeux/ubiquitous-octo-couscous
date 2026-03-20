import type { ApiResponse, PaginatedResponse, LoyaltyProgram } from '@bonuscard/shared';
import type { BonusCardClient } from './client';

export interface ListProgramsParams {
  page?: number;
  pageSize?: number;
  is_active?: boolean;
}

export interface ProgramStats {
  program_id: string;
  total_cards: number;
  active_cards: number;
  total_events: number;
  total_rewards_granted: number;
  total_rewards_redeemed: number;
  events_today: number;
  events_this_week: number;
  events_this_month: number;
}

export class ProgramsApi {
  constructor(private client: BonusCardClient) {}

  /**
   * List loyalty programs with optional filters and pagination.
   */
  async list(params?: ListProgramsParams): Promise<ApiResponse<PaginatedResponse<LoyaltyProgram>>> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));
    if (params?.is_active !== undefined) query.set('is_active', String(params.is_active));

    const qs = query.toString();
    return this.client.request<PaginatedResponse<LoyaltyProgram>>('GET', `/v1/programs${qs ? `?${qs}` : ''}`);
  }

  /**
   * Get a single loyalty program by its ID.
   */
  async getById(programId: string): Promise<ApiResponse<LoyaltyProgram>> {
    return this.client.request<LoyaltyProgram>('GET', `/v1/programs/${programId}`);
  }

  /**
   * Get aggregated stats for a loyalty program.
   */
  async getStats(programId: string): Promise<ApiResponse<ProgramStats>> {
    return this.client.request<ProgramStats>('GET', `/v1/programs/${programId}/stats`);
  }
}
