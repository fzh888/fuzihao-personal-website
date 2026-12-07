export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 50;

export interface PaginationRequest {
  page: number;
  pageSize: number;
  from: number;
  to: number;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

function positiveInteger(value: string | null, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return parsed;
}

export function parsePagination(
  searchParams: URLSearchParams,
  defaultPageSize = DEFAULT_PAGE_SIZE
): PaginationRequest {
  const page = positiveInteger(searchParams.get('page'), 1);
  const requestedPageSize = positiveInteger(
    searchParams.get('pageSize'),
    Math.min(defaultPageSize, MAX_PAGE_SIZE)
  );
  const pageSize = Math.min(requestedPageSize, MAX_PAGE_SIZE);
  const from = (page - 1) * pageSize;
  return { page, pageSize, from, to: from + pageSize - 1 };
}

export function paginationMeta(
  request: PaginationRequest,
  total: number
): PaginationMeta {
  const safeTotal = Math.max(0, total);
  const totalPages = Math.max(1, Math.ceil(safeTotal / request.pageSize));
  return {
    page: request.page,
    pageSize: request.pageSize,
    total: safeTotal,
    totalPages,
    hasPrevious: request.page > 1,
    hasNext: request.page < totalPages,
  };
}
