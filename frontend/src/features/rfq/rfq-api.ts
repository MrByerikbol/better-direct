export const rfqStatuses = ["Draft", "Submitted", "Won", "Lost"] as const;
export type RfqStatus = (typeof rfqStatuses)[number];

export interface RfqProductOption {
  id: string;
  sku: string;
  description: string;
  manufacturer: string;
  category: string;
}

export interface RfqSellerOption {
  id: string;
  name: string;
  contracts: Rfq["contract"][];
}

export interface Rfq {
  id: string;
  status: RfqStatus;
  canDecide: boolean;
  createdDate: string;
  submittedDate: string | null;
  closedDate: string | null;
  contract: { id: string; code: string; name: string };
  governmentUser: { id: string; name: string } | null;
  sellerOrganization: { id: string; name: string };
  products: (RfqProductOption & {
    sellPriceCents: number | null;
    quantity: number;
  })[];
}

export interface SellerQuote extends Omit<Rfq, "products" | "canDecide"> {
  revision: number;
  revisionCount: number;
  managerNames?: string[];
  externalReference: string | null;
  sellerRep: { id: string; name: string } | null;
  importedFromExport: boolean;
  exceptions: { sku: string; quantity: number; excluded: boolean; description?: string | null;
    notes?: string | null; costCents?: number | null; sellPriceCents?: number | null; reason?: "off-contract" | "zero-quantity" }[];
  modifiedDate: string;
  governmentOrganization: { id: string; name: string };
  createdBy: { id: string; name: string };
  products: (Rfq["products"][number] & {
    costCents: number | null;
    listPriceCents: number | null;
    ceilingPriceCents: number;
    currentListPriceCents: number | null;
    currentCeilingPriceCents: number | null;
    costSetter: { id: string; name: string } | null;
    createdDate: string;
    notes: string | null;
  })[];
}

export type BuyerDecision = "confirm" | "decline";

export function decideRfq(token: string, quoteId: string, decision: BuyerDecision) {
  return request<{ id: string; status: "Won" | "Lost" }>(token, "decision", {
    method: "POST", body: JSON.stringify({ quoteId, decision }),
  });
}

export interface QuoteLinePricing {
  productId: string;
  costCents: number | null;
  sellPriceCents: number | null;
}

export interface QuoteRevision {
  revision: number;
  savedAt: string;
  savedBy: { id: string; name: string } | null;
  workedManagers: { id: string; name: string }[];
  products: Pick<SellerQuote["products"][number], "sku" | "description" | "quantity" | "costCents" | "sellPriceCents" | "listPriceCents" | "ceilingPriceCents">[];
  exceptions: SellerQuote["exceptions"];
}

export interface QuoteActivity {
  changedAt: string;
  actorName: string;
  kind: "status" | "cost" | "sell-price";
  sku: string | null;
  previousValue: string | null;
  nextValue: string | null;
}

export interface SalesQuoteSummary {
  counts: Record<RfqStatus, number>;
  costCents: string;
  sellCents: string;
  profitCents: string;
  pricedQuotes: number;
  aboveCeiling: number;
  unavailable: number;
}

export function listSalesQuotes(token: string, query: RfqQuery, signal: AbortSignal) {
  return request<{ items: SellerQuote[]; total: number; summary: SalesQuoteSummary }>(
    token, `/api/business/sales-manager/list?${listParams(query)}`, { signal },
  );
}

export function listProgramQuotes(token: string, query: RfqQuery, signal: AbortSignal) {
  return request<{ items: SellerQuote[]; total: number }>(token, `/api/business/program-manager/quotes?${listParams(query)}`, { signal });
}

export function listProgramContracts(token: string, signal: AbortSignal) {
  return request<{ items: Rfq["contract"][]; assignedContractIds: string[] }>(token, "/api/business/program-manager/contracts", { signal });
}

export interface SalesRepOption { id: string; name: string; email: string }

export async function listAssignableReps(token: string, signal: AbortSignal): Promise<SalesRepOption[]> {
  return (await request<{ items: SalesRepOption[] }>(token, "/api/business/program-manager/reps", { signal })).items;
}

export function assignQuoteRep(token: string, quote: SellerQuote, repId: string) {
  return request<{ id: string }>(token, "/api/business/program-manager/assign", {
    method: "POST", body: JSON.stringify({ quoteId: quote.id, revision: quote.revision, repId }),
  });
}

export function listSalesQuoteActivity(token: string, quoteId: string, signal: AbortSignal) {
  const params = new URLSearchParams({ quoteId });
  return request<{ revisions: QuoteRevision[]; activity: QuoteActivity[] }>(token, `/api/business/sales-manager/activity?${params}`, { signal });
}

export async function listQuoteRevisions(token: string, quoteId: string, signal: AbortSignal): Promise<QuoteRevision[]> {
  const params = new URLSearchParams({ quoteId });
  return (await request<{ items: QuoteRevision[] }>(token, `seller/history?${params}`, { signal })).items;
}

export function writeSellerQuote(token: string, quote: SellerQuote, lines: QuoteLinePricing[], excludedSkus: string[], submit: boolean) {
  return request<{ id: string; status: "Draft" | "Submitted" }>(token, submit ? "seller/submit" : "seller/save-draft", {
    method: "POST", body: JSON.stringify({ quoteId: quote.id, revision: quote.revision, lines, excludedSkus }),
  });
}

export interface RfqFilters {
  assignment?: "assigned" | "unassigned" | "";
  search: string;
  contractId: string;
  status: string;
}

export interface RfqQuery extends RfqFilters {
  page: number;
  pageSize: number;
}

export class RfqApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function listRfqs(token: string, query: RfqQuery, signal: AbortSignal): Promise<{ items: Rfq[]; total: number }> {
  return request(token, `list?${listParams(query)}`, { signal });
}

export function listSellerQuotes(token: string, query: RfqQuery, signal: AbortSignal): Promise<{ items: SellerQuote[]; total: number }> {
  return request(token, `seller/list?${listParams(query)}`, { signal });
}

export async function listSellerQuoteContracts(token: string, signal: AbortSignal): Promise<Rfq["contract"][]> {
  return (await request<{ items: Rfq["contract"][] }>(token, "seller/contracts", { signal })).items;
}

function listParams(query: RfqQuery): URLSearchParams {
  const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize) });
  for (const key of ["search", "contractId", "status", "assignment"] as const) {
    const value = query[key];
    if (value) params.set(key, value);
  }
  return params;
}

async function request<T>(token: string, path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path.startsWith("/") ? path : `/api/business/rfq/${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.body && { "Content-Type": "application/json" }) },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new RfqApiError(response.status, error?.error ?? "Could not complete the RFQ request.");
  }
  return response.json();
}

export async function listRfqSellers(token: string, signal: AbortSignal): Promise<RfqSellerOption[]> {
  return (await request<{ items: RfqSellerOption[] }>(token, "sellers", { signal })).items;
}

export async function listRfqProducts(token: string, sellerOrgId: string, contractId: string, signal: AbortSignal): Promise<RfqProductOption[]> {
  const params = new URLSearchParams({ sellerOrgId, contractId });
  return (await request<{ items: RfqProductOption[] }>(token, `products?${params}`, { signal })).items;
}

export function createRfq(token: string, sellerOrgId: string, contractId: string, products: { productId: string; quantity: number }[]) {
  return request<{ id: string }>(token, "create", {
    method: "POST", body: JSON.stringify({ sellerOrgId, contractId, products }),
  });
}
