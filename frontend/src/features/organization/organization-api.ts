export type OrganizationType = "buyer" | "seller";

export interface Organization {
  id: string;
  name: string;
  type: OrganizationType;
}

export interface OrganizationQuery {
  search: string;
  type: OrganizationType | "";
  page: number;
  pageSize: number;
}

interface OrganizationPage {
  items: Organization[];
  total: number;
}

export class OrganizationApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function listOrganizations(token: string, query: OrganizationQuery, signal: AbortSignal): Promise<OrganizationPage> {
  const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) });
  if (query.search) params.set("search", query.search);
  if (query.type) params.set("type", query.type);

  const response = await fetch(`/api/core/organization/list?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (response.status === 401) throw new OrganizationApiError(401, "Your session has expired.");
  if (response.status === 403) throw new OrganizationApiError(403, "You do not have access to organizations.");
  if (!response.ok) throw new OrganizationApiError(response.status, "Could not load organizations. Please try again.");
  return response.json();
}
