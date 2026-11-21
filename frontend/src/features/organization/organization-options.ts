import { listOrganizations } from "./organization-api";
import type { Organization } from "./organization-api";

export async function loadOrganizationOptions(token: string, signal: AbortSignal): Promise<Organization[]> {
  const items: Organization[] = [];
  const pageSize = 100;
  for (let page = 1; ; page++) {
    const result = await listOrganizations(token, { search: "", type: "", page, pageSize }, signal);
    items.push(...result.items);
    if (page * pageSize >= result.total || !result.items.length) return items;
  }
}
