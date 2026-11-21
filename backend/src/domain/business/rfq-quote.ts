export const quoteStatuses = ["Draft", "Submitted", "Won", "Lost"] as const;
export type QuoteStatus = (typeof quoteStatuses)[number];
export type QuoteDecisionStatus = Extract<QuoteStatus, "Won" | "Lost">;

export interface GovernmentQuoteListItem {
  id: string;
  status: QuoteStatus;
  createdDate: string;
  modifiedDate: string;
  submittedDate: string | null;
  closedDate: string | null;
  createdBy: { id: string; name: string };
  contract: { id: string; code: string; name: string };
  governmentUser: { id: string; name: string } | null;
  governmentOrganization: { id: string; name: string };
  sellerOrganization: { id: string; name: string };
  products: GovernmentQuoteProduct[];
}

export interface GovernmentQuoteProduct {
  id: string;
  sku: string;
  description: string;
  manufacturer: string;
  category: string;
  sellPriceCents: number | null;
  quantity: number;
}

export interface SellerQuoteProduct extends GovernmentQuoteProduct {
  costCents: number | null;
  costSetter: { id: string; name: string } | null;
  listPriceCents: number | null;
  ceilingPriceCents: number;
  currentCeilingPriceCents: number | null;
  currentListPriceCents: number | null;
  createdDate: string;
  notes: string | null;
}

export interface SellerQuoteListItem extends Omit<GovernmentQuoteListItem, "products"> {
  products: SellerQuoteProduct[];
  revision: number;
  revisionCount: number;
  managerNames?: string[];
  externalReference: string | null;
  sellerRep: { id: string; name: string } | null;
  importedFromExport: boolean;
  exceptions: { sku: string; quantity: number; excluded: boolean; description?: string | null;
    notes?: string | null; costCents?: number | null; sellPriceCents?: number | null; reason?: "off-contract" | "zero-quantity" }[];
}

export interface SellerQuoteScope {
  orgId: string;
  managerId: string;
}

export interface SalesQuoteActivity {
  changedAt: string;
  actorName: string;
  kind: "status" | "cost" | "sell-price";
  sku: string | null;
  previousValue: string | null;
  nextValue: string | null;
}

export interface SalesQuoteSummary {
  counts: Record<QuoteStatus, number>;
  costCents: string;
  sellCents: string;
  profitCents: string;
  pricedQuotes: number;
  aboveCeiling: number;
  unavailable: number;
}

export interface QuoteLinePricing {
  productId: string;
  costCents: number | null;
  sellPriceCents: number | null;
}

export interface QuoteDraftWrite {
  revision: number;
  prices: Map<string, QuoteLinePricing>;
  excludedSkus: string[];
}

export interface QuoteRevisionSnapshot {
  revision: number;
  savedAt: string;
  savedBy: { id: string; name: string } | null;
  workedManagers: { id: string; name: string }[];
  products: {
    sku: string;
    description: string;
    quantity: number;
    costCents: number | null;
    sellPriceCents: number | null;
    listPriceCents: number | null;
    ceilingPriceCents: number;
  }[];
  exceptions: SellerQuoteListItem["exceptions"];
}

export interface RfqCatalogProduct {
  id: string;
  sku: string;
  description: string;
  manufacturer: string;
  category: string;
}

export interface RfqSeller {
  id: string;
  name: string;
  contracts: { id: string; code: string; name: string }[];
}

export interface CreateRfq {
  sellerOrgId: string;
  contractId: string;
  products: { productId: string; quantity: number }[];
}
