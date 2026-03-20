import type { ApiResponse } from '@bonuscard/shared';

export interface BonusCardClientOptions {
  apiKey: string;
  baseUrl?: string;
}

export class BonusCardClient {
  private apiKey: string;
  private baseUrl: string;

  constructor(options: BonusCardClientOptions) {
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl ?? 'https://api.bonuscard.app';
  }

  async request<T>(method: string, path: string, body?: unknown): Promise<ApiResponse<T>> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return res.json() as Promise<ApiResponse<T>>;
  }
}
