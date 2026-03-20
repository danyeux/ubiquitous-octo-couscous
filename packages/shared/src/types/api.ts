export type ApiResponse<T> = {
  success: true;
  data: T;
} | {
  success: false;
  error: ApiError;
};

export type ApiError = {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  statusCode: number;
};

export type PaginatedResponse<T> = {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
};

export type ApiKeyScope =
  | 'programs:read'
  | 'programs:write'
  | 'customers:read'
  | 'customers:write'
  | 'events:read'
  | 'events:write'
  | 'rewards:read'
  | 'rewards:write'
  | 'webhooks:manage';
