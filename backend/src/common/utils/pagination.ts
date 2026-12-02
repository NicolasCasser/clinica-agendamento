export const DEFAULT_PAGE_SIZE = 20;

export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function buildPaginationMeta(
  total: number,
  page: number,
): PaginationMeta {
  return {
    total,
    page,
    pageSize: DEFAULT_PAGE_SIZE,
    totalPages: total === 0 ? 0 : Math.ceil(total / DEFAULT_PAGE_SIZE),
  };
}
