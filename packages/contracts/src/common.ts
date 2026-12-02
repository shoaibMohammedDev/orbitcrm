export interface PaginationQuery {
  page?: number;
  pageSize?: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface CrmListQuery extends PaginationQuery {
  q?: string | undefined;
  sort?: string | undefined;
  status?: string | undefined;
}
