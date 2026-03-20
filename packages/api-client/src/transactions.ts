import type { ApiResponse, PaginatedResponse, LoyaltyEvent, CollectionResult } from '@bonuscard/shared';
import type { BonusCardClient } from './client';

export interface CreateTransactionInput {
  program_id: string;
  customer_id: string;
  source?: 'nfc' | 'qr' | 'pos_api' | 'web_widget' | 'manual';
  value?: number;
  metadata?: Record<string, unknown>;
}

export interface ListTransactionsParams {
  program_id?: string;
  customer_id?: string;
  card_id?: string;
  page?: number;
  pageSize?: number;
}

export class TransactionsApi {
  constructor(private client: BonusCardClient) {}

  /**
   * Create a new loyalty transaction (stamp or points event).
   */
  async create(input: CreateTransactionInput): Promise<ApiResponse<CollectionResult>> {
    return this.client.request<CollectionResult>('POST', '/v1/transactions', input);
  }

  /**
   * List transactions with optional filters and pagination.
   */
  async list(params?: ListTransactionsParams): Promise<ApiResponse<PaginatedResponse<LoyaltyEvent>>> {
    const query = new URLSearchParams();
    if (params?.program_id) query.set('program_id', params.program_id);
    if (params?.customer_id) query.set('customer_id', params.customer_id);
    if (params?.card_id) query.set('card_id', params.card_id);
    if (params?.page) query.set('page', String(params.page));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));

    const qs = query.toString();
    return this.client.request<PaginatedResponse<LoyaltyEvent>>('GET', `/v1/transactions${qs ? `?${qs}` : ''}`);
  }

  /**
   * Get a single transaction by its ID.
   */
  async getById(transactionId: string): Promise<ApiResponse<LoyaltyEvent>> {
    return this.client.request<LoyaltyEvent>('GET', `/v1/transactions/${transactionId}`);
  }
}
