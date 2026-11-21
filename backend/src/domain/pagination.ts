export interface PaginationOptions {
  readonly page?: number;
  readonly pageSize?: number;
}

export interface Page<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
}

export class PaginationError extends RangeError {}

export function resolvePagination({ page = 1, pageSize = 20 }: PaginationOptions) {
  if (!Number.isSafeInteger(page) || page < 1) {
    throw new PaginationError("Page must be a positive integer.");
  }
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new PaginationError("Page size must be an integer between 1 and 100.");
  }

  const offset = (page - 1) * pageSize;
  if (!Number.isSafeInteger(offset)) {
    throw new PaginationError("Page offset is too large.");
  }
  return { page, pageSize, offset };
}
