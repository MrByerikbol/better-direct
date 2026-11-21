type UserRole = "superadmin" | "government" | "sales-rep" | "sales-manager" | "program-manager";

export interface User {
  id: string;
  name: string;
  email: string;
  company: string | null;
  organizationId: string | null;
  contractIds: string[];
  roles: string;
  active: boolean;
}

export interface UserInput {
  name: string;
  email: string;
  active: boolean;
  organizationId: string | null;
  roles: string[];
  contractIds: string[];
  password?: string;
}

export interface UserQuery {
  search: string;
  role: UserRole | "";
  page: number;
  pageSize: number;
}

interface UserPage {
  items: User[];
  total: number;
}

export class UserApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function listUsers(token: string, query: UserQuery, signal: AbortSignal): Promise<UserPage> {
  const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) });
  if (query.search) params.set("search", query.search);
  if (query.role) params.set("role", query.role);

  const response = await fetch(`/api/core/user/list?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
  if (response.status === 401) throw new UserApiError(401, "Your session has expired.");
  if (response.status === 403) throw new UserApiError(403, "You do not have access to users.");
  if (!response.ok) throw new UserApiError(response.status, "Could not load users. Please try again.");
  return response.json();
}

async function writeUser(token: string, path: string, method: string, input?: UserInput): Promise<void> {
  const response = await fetch(`/api/core/user/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(input && { "Content-Type": "application/json" }) },
    body: input && JSON.stringify(input),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new UserApiError(response.status, body?.error ?? "Could not save the user change.");
  }
}

export function saveUser(token: string, input: UserInput, id?: string): Promise<void> {
  return id
    ? writeUser(token, `update?id=${encodeURIComponent(id)}`, "PUT", input)
    : writeUser(token, "create", "POST", input);
}

export function deleteUser(token: string, id: string): Promise<void> {
  return writeUser(token, `delete?id=${encodeURIComponent(id)}`, "DELETE");
}
