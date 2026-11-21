export function parseListQuery(params: URLSearchParams) {
  const integer = (value: string | null) =>
    value === null ? undefined : /^[0-9]+$/.test(value) ? Number(value) : NaN;

  return {
    page: integer(params.get("page")),
    pageSize: integer(params.get("pageSize")),
    search: params.get("search") ?? undefined,
  };
}
