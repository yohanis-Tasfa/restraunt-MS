export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Normalizes page & limit query arguments and computes Prisma skip offset.
 */
export function parsePagination(
  page?: number | string,
  limit?: number | string,
  defaultLimit = 20,
  maxLimit = 500
): PaginationParams {
  const parsedPage = Math.max(1, parseInt(String(page ?? 1), 10) || 1);
  const parsedLimit = Math.min(
    maxLimit,
    Math.max(1, parseInt(String(limit ?? defaultLimit), 10) || defaultLimit)
  );
  return {
    page: parsedPage,
    limit: parsedLimit,
    skip: (parsedPage - 1) * parsedLimit,
  };
}

/**
 * Builds standard API pagination metadata object.
 */
export function buildPaginationMeta(total: number, page: number, limit: number): PaginationMeta {
  return {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / Math.max(1, limit)),
  };
}
