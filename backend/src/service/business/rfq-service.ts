import type { ListGovernmentQuotesOptions, RfqDao } from "../../dao/business/rfq-dao.ts";
import type { CreateRfq, GovernmentQuoteListItem, RfqCatalogProduct, RfqSeller } from "../../domain/business/rfq-quote.ts";
import type { QuoteDecisionStatus } from "../../domain/business/rfq-quote.ts";
import type { QuoteLinePricing, SellerQuoteListItem, SellerQuoteScope } from "../../domain/business/rfq-quote.ts";
import type { Page } from "../../domain/pagination.ts";

export interface RfqService {
  listForGovernmentOrganization(orgId: string, options?: ListGovernmentQuotesOptions): Page<GovernmentQuoteListItem>;
  decideQuote(buyer: { userId: string; orgId: string }, body: unknown): { id: string; status: QuoteDecisionStatus };
  listForSellerManager(scope: SellerQuoteScope, options?: ListGovernmentQuotesOptions): Page<SellerQuoteListItem>;
  listForSalesRep(scope: SellerQuoteScope, options?: ListGovernmentQuotesOptions): Page<SellerQuoteListItem>;
  listSellerContracts(orgId: string): RfqSeller["contracts"];
  listSellerReps(orgId: string): ReturnType<RfqDao["listSellerReps"]>;
  assignSalesRep(scope: SellerQuoteScope, body: unknown): string;
  listForSalesManager(orgId: string, options?: ListGovernmentQuotesOptions): ReturnType<RfqDao["listForSalesManager"]>;
  listSalesActivity(orgId: string, quoteId: string): NonNullable<ReturnType<RfqDao["listSalesActivity"]>>;
  listManagerContracts(managerId: string): RfqSeller["contracts"];
  listRevisions(scope: SellerQuoteScope, quoteId: string): NonNullable<ReturnType<RfqDao["listRevisions"]>>;
  writeQuote(scope: SellerQuoteScope, body: unknown, submit: boolean): string;
  listSellers(): RfqSeller[];
  listProducts(sellerId: string, contractId: string): RfqCatalogProduct[];
  create(buyer: { userId: string; orgId: string }, body: unknown): string;
}

export class RfqInputError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function isCents(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function readCreateInput(body: unknown): CreateRfq {
  const { sellerOrgId, contractId, products } = (body ?? {}) as Record<string, unknown>;
  if (typeof sellerOrgId !== "string" || !sellerOrgId.trim() || typeof contractId !== "string" || !contractId.trim()) {
    throw new RfqInputError("Select a seller and contract.");
  }
  if (!Array.isArray(products) || products.length < 1 || products.length > 100) {
    throw new RfqInputError("Select between 1 and 100 products.");
  }
  const seen = new Set<string>();
  const items = products.map(item => {
    const { productId, quantity } = (item ?? {}) as Record<string, unknown>;
    if (typeof productId !== "string" || !productId.trim() || typeof quantity !== "number" ||
        !Number.isSafeInteger(quantity) || quantity < 1) {
      throw new RfqInputError("Every selected product needs a positive whole-number quantity.");
    }
    const id = productId.trim();
    if (seen.has(id)) throw new RfqInputError("Select each product only once.");
    seen.add(id);
    return { productId: id, quantity };
  });
  return { sellerOrgId: sellerOrgId.trim(), contractId: contractId.trim(), products: items };
}

export class DefaultRfqService implements RfqService {
  private readonly dao: RfqDao;

  constructor(dao: RfqDao) {
    this.dao = dao;
  }

  listForGovernmentOrganization(orgId: string, options?: ListGovernmentQuotesOptions): Page<GovernmentQuoteListItem> {
    return this.dao.listForGovernmentOrganization(orgId, options);
  }

  decideQuote(buyer: { userId: string; orgId: string }, body: unknown): { id: string; status: QuoteDecisionStatus } {
    const { quoteId, decision } = (body ?? {}) as Record<string, unknown>;
    if (typeof quoteId !== "string" || !quoteId.trim() || (decision !== "confirm" && decision !== "decline")) {
      throw new RfqInputError("Provide a quote ID and choose confirm or decline.");
    }
    const id = quoteId.trim();
    const status = decision === "confirm" ? "Won" : "Lost";
    const result = this.dao.decideQuote(buyer, id, status);
    if (result === "missing") throw new RfqInputError("Quote not found for this buyer.", 404);
    if (result === "conflict") throw new RfqInputError("Only a submitted quote can be confirmed or declined.", 409);
    return { id, status };
  }

  listForSellerManager(scope: SellerQuoteScope, options?: ListGovernmentQuotesOptions): Page<SellerQuoteListItem> {
    return this.dao.listForSellerManager(scope, options);
  }

  listForSalesRep(scope: SellerQuoteScope, options?: ListGovernmentQuotesOptions): Page<SellerQuoteListItem> {
    return this.dao.listForSalesRep(scope, options);
  }

  listSellerContracts(orgId: string): RfqSeller["contracts"] {
    return this.dao.listSellerContracts(orgId);
  }

  listSellerReps(orgId: string): ReturnType<RfqDao["listSellerReps"]> {
    return this.dao.listSellerReps(orgId);
  }

  assignSalesRep(scope: SellerQuoteScope, body: unknown): string {
    const { quoteId, repId, revision } = (body ?? {}) as Record<string, unknown>;
    if (typeof quoteId !== "string" || !quoteId.trim() || typeof repId !== "string" || !repId.trim() || !isCents(revision)) {
      throw new RfqInputError("Provide a quote, sales rep, and current revision.");
    }
    const id = quoteId.trim();
    const result = this.dao.assignSalesRep(scope, id, repId.trim(), revision);
    if (result === "missing") throw new RfqInputError("Quote not found for your assigned contracts.", 404);
    if (result === "conflict") throw new RfqInputError("This draft changed. Close and reopen it before assigning a rep.", 409);
    if (result === "invalid-rep") throw new RfqInputError("Select an active sales rep in your seller organization.");
    return id;
  }

  listForSalesManager(orgId: string, options?: ListGovernmentQuotesOptions): ReturnType<RfqDao["listForSalesManager"]> {
    return this.dao.listForSalesManager(orgId, options);
  }

  listSalesActivity(orgId: string, quoteId: string): NonNullable<ReturnType<RfqDao["listSalesActivity"]>> {
    if (!quoteId.trim()) throw new RfqInputError("Provide a quote ID.");
    const result = this.dao.listSalesActivity(orgId, quoteId.trim());
    if (!result) throw new RfqInputError("Quote not found for your seller organization.", 404);
    return result;
  }

  listManagerContracts(managerId: string): RfqSeller["contracts"] {
    return this.dao.listManagerContracts(managerId);
  }

  listRevisions(scope: SellerQuoteScope, quoteId: string): NonNullable<ReturnType<RfqDao["listRevisions"]>> {
    if (!quoteId.trim()) throw new RfqInputError("Provide a quote ID.");
    const revisions = this.dao.listRevisions(scope, quoteId.trim());
    if (!revisions) throw new RfqInputError("Quote not found for your assigned contracts.", 404);
    return revisions;
  }

  writeQuote(scope: SellerQuoteScope, body: unknown, submit: boolean): string {
    const { quoteId, lines, revision, excludedSkus = [] } = (body ?? {}) as Record<string, unknown>;
    if (typeof quoteId !== "string" || !quoteId.trim() || !isCents(revision) ||
        !Array.isArray(lines) || lines.length > 100 || (submit && !lines.length) ||
        !Array.isArray(excludedSkus) || excludedSkus.length > 100 ||
        excludedSkus.some(sku => typeof sku !== "string" || !sku.trim())) {
      throw new RfqInputError("Provide the quote ID, revision, and prices for all quote lines.");
    }

    const prices = new Map<string, QuoteLinePricing>();
    for (const line of lines) {
      const { productId, costCents, sellPriceCents } = (line ?? {}) as Record<string, unknown>;
      const valid = (value: unknown): value is number | null => isCents(value) || (!submit && value === null);
      if (typeof productId !== "string" || !productId.trim() || !valid(costCents) || !valid(sellPriceCents)) {
        throw new RfqInputError("Every line needs a product and nonnegative unit cost and sell price in cents.");
      }
      const id = productId.trim();
      if (prices.has(id)) throw new RfqInputError("Provide prices for each product only once.");
      prices.set(id, { productId: id, costCents, sellPriceCents });
    }

    const id = quoteId.trim();
    const result = this.dao.writeQuote(scope, id, { prices, revision, excludedSkus }, submit);
    switch (result.kind) {
      case "saved": return id;
      case "missing": throw new RfqInputError("Quote not found among your assigned quotes.", 404);
      case "not-draft": throw new RfqInputError("Only a draft quote can be changed.", 409);
      case "conflict": throw new RfqInputError("Someone else saved changes to this draft. Close and reopen it to load their changes.", 409);
      case "exceptions": throw new RfqInputError("Review and exclude every flagged item before submitting.", 409);
      case "unknown-exception": throw new RfqInputError("One or more flagged items could not be found.");
      case "incomplete": throw new RfqInputError("Provide prices for every product on the quote.");
      case "unavailable": throw new RfqInputError(`${result.sku} is no longer available under this contract.`, 409);
      case "above-ceiling": throw new RfqInputError(`${result.sku} exceeds the current ceiling of $${(result.ceiling / 100).toFixed(2)}.`, 409);
    }
  }

  listSellers(): RfqSeller[] {
    return this.dao.listSellers();
  }

  listProducts(sellerId: string, contractId: string): RfqCatalogProduct[] {
    if (!sellerId || !contractId) throw new RfqInputError("Select a seller and contract.");
    return this.dao.listProducts(sellerId, contractId);
  }

  create(buyer: { userId: string; orgId: string }, body: unknown): string {
    const input = readCreateInput(body);
    const id = `RFQ-${randomBytes(8).toString("hex").toUpperCase()}`;
    if (!this.dao.create(id, buyer, input)) {
      throw new RfqInputError("One or more products are no longer available for this seller and contract.");
    }
    return id;
  }
}
import { randomBytes } from "node:crypto";
