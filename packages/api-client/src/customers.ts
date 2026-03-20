import type { ApiResponse, PaginatedResponse, CustomerProfile, CustomerCardWithProgram } from '@bonuscard/shared';
import type { BonusCardClient } from './client';

export interface ListCustomersParams {
  program_id?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export class CustomersApi {
  constructor(private client: BonusCardClient) {}

  /**
   * List customers with optional filters and pagination.
   */
  async list(params?: ListCustomersParams): Promise<ApiResponse<PaginatedResponse<CustomerProfile>>> {
    const query = new URLSearchParams();
    if (params?.program_id) query.set('program_id', params.program_id);
    if (params?.search) query.set('search', params.search);
    if (params?.page) query.set('page', String(params.page));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));

    const qs = query.toString();
    return this.client.request<PaginatedResponse<CustomerProfile>>('GET', `/v1/customers${qs ? `?${qs}` : ''}`);
  }

  /**
   * Get a single customer by their ID.
   */
  async getById(customerId: string): Promise<ApiResponse<CustomerProfile>> {
    return this.client.request<CustomerProfile>('GET', `/v1/customers/${customerId}`);
  }

  /**
   * Get all loyalty cards belonging to a customer.
   */
  async getCards(customerId: string): Promise<ApiResponse<CustomerCardWithProgram[]>> {
    return this.client.request<CustomerCardWithProgram[]>('GET', `/v1/customers/${customerId}/cards`);
  }
}
