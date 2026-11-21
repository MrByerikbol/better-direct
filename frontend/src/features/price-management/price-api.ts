export interface PriceKey {
  contractId: string;
  productId: string;
}

export interface PriceInput extends PriceKey {
  listPriceCents: number | null;
  ceilingPriceCents: number;
}

export interface PriceRow extends PriceInput {
  contractCode: string;
  contractName: string;
  sku: string;
  description: string;
  manufacturer: string;
  category: string;
}

export interface PriceOptions {
  contracts: { id: string; code: string; name: string }[];
  products: { id: string; sku: string; description: string }[];
}

export class PriceApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request(token: string, path: string, options: RequestInit = {}): Promise<Response> {
  const response = await fetch(`/api/business/price-management/${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.body && { "Content-Type": "application/json" }) },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new PriceApiError(response.status, body?.error ?? "Could not complete the price request.");
  }
  return response;
}

export interface PriceQuery {
  search: string;
  contractId: string;
  page: number;
  pageSize: number;
}

export async function listPrices(token: string, query: PriceQuery, signal: AbortSignal): Promise<{ items: PriceRow[]; total: number }> {
  const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) });
  if (query.search) params.set("search", query.search);
  if (query.contractId) params.set("contractId", query.contractId);
  return (await request(token, `list?${params}`, { signal })).json();
}

export async function getPriceOptions(token: string, signal: AbortSignal): Promise<PriceOptions> {
  return (await request(token, "options", { signal })).json();
}

export async function savePrice(token: string, price: PriceInput, create: boolean): Promise<void> {
  await request(token, create ? "create" : "update", { method: create ? "POST" : "PUT", body: JSON.stringify(price) });
}

export async function deletePrice(token: string, { contractId, productId }: PriceKey): Promise<void> {
  const params = new URLSearchParams({ contractId, productId });
  await request(token, `delete?${params}`, { method: "DELETE" });
}
