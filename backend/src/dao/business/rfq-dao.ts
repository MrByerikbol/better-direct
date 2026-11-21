import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import type { GovernmentQuoteListItem, GovernmentQuoteProduct, QuoteDecisionStatus, QuoteStatus } from "../../domain/business/rfq-quote.ts";
import type { CreateRfq, RfqCatalogProduct, RfqSeller } from "../../domain/business/rfq-quote.ts";
import type { QuoteDraftWrite, QuoteRevisionSnapshot, SalesQuoteActivity, SalesQuoteSummary, SellerQuoteListItem, SellerQuoteProduct, SellerQuoteScope } from "../../domain/business/rfq-quote.ts";
import { resolvePagination } from "../../domain/pagination.ts";
import type { Page, PaginationOptions } from "../../domain/pagination.ts";

export interface ListGovernmentQuotesOptions extends PaginationOptions {
  assignment?: "assigned" | "unassigned";
  contractId?: string;
  status?: QuoteStatus;
  search?: string;
}

export interface RfqDao {
  listForGovernmentOrganization(orgId: string, options?: ListGovernmentQuotesOptions): Page<GovernmentQuoteListItem>;
  decideQuote(buyer: { userId: string; orgId: string }, quoteId: string, status: QuoteDecisionStatus): "saved" | "missing" | "conflict";
  listForSellerManager(scope: SellerQuoteScope, options?: ListGovernmentQuotesOptions): Page<SellerQuoteListItem>;
  listForSalesRep(scope: SellerQuoteScope, options?: ListGovernmentQuotesOptions): Page<SellerQuoteListItem>;
  listSellerReps(orgId: string): { id: string; name: string; email: string }[];
  listSellerContracts(orgId: string): RfqSeller["contracts"];
  assignSalesRep(scope: SellerQuoteScope, quoteId: string, repId: string, revision: number): "saved" | "missing" | "conflict" | "invalid-rep";
  listForSalesManager(orgId: string, options?: ListGovernmentQuotesOptions): Page<SellerQuoteListItem> & { summary: SalesQuoteSummary };
  listSalesActivity(orgId: string, quoteId: string): { revisions: QuoteRevisionSnapshot[]; activity: SalesQuoteActivity[] } | undefined;
  listManagerContracts(managerId: string): RfqSeller["contracts"];
  listRevisions(scope: SellerQuoteScope, quoteId: string): QuoteRevisionSnapshot[] | undefined;
  writeQuote(scope: SellerQuoteScope, quoteId: string, draft: QuoteDraftWrite, submit: boolean): QuoteWriteResult;
  listSellers(): RfqSeller[];
  listProducts(sellerId: string, contractId: string): RfqCatalogProduct[];
  create(id: string, buyer: { userId: string; orgId: string }, input: CreateRfq): boolean;
}

type QuoteWriteResult =
  | { kind: "saved" | "missing" | "not-draft" | "incomplete" | "conflict" | "exceptions" | "unknown-exception" }
  | { kind: "unavailable"; sku: string }
  | { kind: "above-ceiling"; sku: string; ceiling: number };

export class SqliteRfqDao implements RfqDao {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  listSellers(): RfqSeller[] {
    return this.db.prepare(`
      SELECT seller.id, seller.name, (
        SELECT json_group_array(json_object('id', contract.id, 'code', contract.code, 'name', contract.name) ORDER BY contract.code)
        FROM rfq_contract AS contract WHERE EXISTS (
          SELECT 1 FROM rfq_price_management AS price WHERE price.contract_id = contract.id AND price.org_id = seller.id
        )
      ) AS contracts
      FROM organizations AS seller WHERE seller.type = 'seller' AND EXISTS (
        SELECT 1 FROM rfq_price_management AS price WHERE price.org_id = seller.id
      )
      ORDER BY seller.name COLLATE NOCASE, seller.id
    `).all().map(row => ({
      id: row.id as string, name: row.name as string,
      contracts: JSON.parse(row.contracts as string) as RfqSeller["contracts"],
    }));
  }

  listProducts(sellerId: string, contractId: string): RfqCatalogProduct[] {
    return this.db.prepare(`
      SELECT product.id, product.sku, product.description, product.manufacturer, product.category
      FROM rfq_price_management AS price
      JOIN rfq_product AS product ON product.id = price.product_id
      JOIN organizations AS seller ON seller.id = price.org_id AND seller.type = 'seller'
      WHERE price.org_id = ? AND price.contract_id = ?
      ORDER BY product.description COLLATE NOCASE, product.sku
    `).all(sellerId, contractId) as unknown as RfqCatalogProduct[];
  }

  create(id: string, buyer: { userId: string; orgId: string }, input: CreateRfq): boolean {
    const { sellerOrgId, contractId, products } = input;
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const findPrice = this.db.prepare(`
        SELECT price.list_price_cents, price.ceiling_price_cents FROM rfq_price_management AS price
        JOIN organizations AS seller ON seller.id = price.org_id AND seller.type = 'seller'
        WHERE price.org_id = ? AND price.contract_id = ? AND price.product_id = ?
      `);
      const lines = products.map(product => findPrice.get(sellerOrgId, contractId, product.productId));
      if (lines.some(line => !line)) {
        this.db.exec("ROLLBACK");
        return false;
      }

      this.db.prepare(`
        INSERT INTO rfq_quote (id, created_by, contract_id, gov_user_id, gov_org_id, seller_org_id)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(id, buyer.userId, contractId, buyer.userId, buyer.orgId, sellerOrgId);

      const insert = this.db.prepare(`
        INSERT INTO rfq_quote_detail (quote_id, product_id, quantity, list_price, ceiling_price)
        VALUES (?, ?, ?, ?, ?)
      `);
      products.forEach(({ productId, quantity }, index) => {
        const price = lines[index]!;
        insert.run(id, productId, quantity, price.list_price_cents, price.ceiling_price_cents);
      });
      this.saveRevision(id, buyer.userId);
      this.recordActivity(id, buyer.userId, "status", null, null, "Draft");
      this.db.exec("COMMIT");
      return true;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  listForGovernmentOrganization(orgId: string, options: ListGovernmentQuotesOptions = {}): Page<GovernmentQuoteListItem> {
    return this.listQuotes<GovernmentQuoteProduct>(orgId, options);
  }

  decideQuote(buyer: { userId: string; orgId: string }, quoteId: string, status: QuoteDecisionStatus): "saved" | "missing" | "conflict" {
    return this.transaction(() => {
      const quote = this.db.prepare(`
        SELECT quote.status FROM rfq_quote AS quote
        JOIN users AS buyer ON buyer.id = quote.gov_user_id AND buyer.organization_id = quote.gov_org_id
        JOIN organizations AS agency ON agency.id = buyer.organization_id AND agency.type = 'buyer'
        JOIN user_roles ON user_roles.user_id = buyer.id
        JOIN roles ON roles.id = user_roles.role_id AND roles.name = 'government'
        WHERE quote.id = ? AND quote.gov_user_id = ? AND quote.gov_org_id = ? AND buyer.active = 1
      `).get(quoteId, buyer.userId, buyer.orgId);
      if (!quote) return "missing";
      if (quote.status !== "Submitted") return "conflict";
      this.db.prepare("UPDATE rfq_quote SET status = ?, modified_date = CURRENT_TIMESTAMP, closed_date = CURRENT_TIMESTAMP WHERE id = ?").run(status, quoteId);
      this.recordActivity(quoteId, buyer.userId, "status", null, "Submitted", status);
      return "saved";
    });
  }

  listForSellerManager(scope: SellerQuoteScope, options: ListGovernmentQuotesOptions = {}): Page<SellerQuoteListItem> {
    return this.listQuotes<SellerQuoteProduct>(scope.orgId, options, true) as Page<SellerQuoteListItem>;
  }

  listForSalesRep(scope: SellerQuoteScope, options: ListGovernmentQuotesOptions = {}): Page<SellerQuoteListItem> {
    return this.listQuotes<SellerQuoteProduct>(scope.orgId, options, true, false, scope.managerId) as Page<SellerQuoteListItem>;
  }

  listSellerReps(orgId: string): { id: string; name: string; email: string }[] {
    return this.db.prepare(`
      SELECT users.id, users.name, users.email FROM users
      JOIN user_roles ON user_roles.user_id = users.id
      JOIN roles ON roles.id = user_roles.role_id AND roles.name = 'sales-rep'
      WHERE users.organization_id = ? AND users.active = 1 ORDER BY users.name COLLATE NOCASE, users.id
    `).all(orgId).map(row => ({ id: row.id as string, name: row.name as string, email: row.email as string }));
  }

  listSellerContracts(orgId: string): RfqSeller["contracts"] {
    return this.db.prepare(`
      SELECT contract.id, contract.code, contract.name FROM rfq_contract AS contract
      WHERE EXISTS (SELECT 1 FROM rfq_price_management WHERE contract_id = contract.id AND org_id = ?)
        OR EXISTS (SELECT 1 FROM rfq_quote WHERE contract_id = contract.id AND seller_org_id = ?)
      ORDER BY contract.code
    `).all(orgId, orgId).map(row => ({ id: row.id as string, code: row.code as string, name: row.name as string }));
  }

  assignSalesRep(scope: SellerQuoteScope, quoteId: string, repId: string, revision: number): "saved" | "missing" | "conflict" | "invalid-rep" {
    return this.transaction(() => {
      const quote = this.db.prepare(`
        SELECT quote.status, quote.revision, quote.seller_rep_id, quote.created_by
        FROM rfq_quote AS quote JOIN rfq_user_contract AS assignment ON assignment.contract_id = quote.contract_id
        JOIN users AS manager ON manager.id = assignment.user_id AND manager.organization_id = quote.seller_org_id
        JOIN user_roles ON user_roles.user_id = manager.id
        JOIN roles ON roles.id = user_roles.role_id AND roles.name = 'program-manager'
        WHERE quote.id = ? AND quote.seller_org_id = ? AND manager.id = ? AND manager.active = 1
      `).get(quoteId, scope.orgId, scope.managerId);
      if (!quote) return "missing";
      if (quote.status !== "Draft" || quote.revision !== revision) return "conflict";
      if (!this.listSellerReps(scope.orgId).some(rep => rep.id === repId)) return "invalid-rep";
      if (quote.seller_rep_id === repId) return "saved";
      this.saveRevision(quoteId, revision === 0 ? quote.created_by as string : null);
      this.db.prepare(`
        UPDATE rfq_quote SET seller_rep_id = ?, revision = revision + 1, modified_date = CURRENT_TIMESTAMP WHERE id = ?
      `).run(repId, quoteId);
      this.saveRevision(quoteId, scope.managerId);
      return "saved";
    });
  }

  listForSalesManager(orgId: string, options: ListGovernmentQuotesOptions = {}): Page<SellerQuoteListItem> & { summary: SalesQuoteSummary } {
    return this.listQuotes<SellerQuoteProduct>(orgId, options, true, true) as Page<SellerQuoteListItem> & { summary: SalesQuoteSummary };
  }

  listSalesActivity(orgId: string, quoteId: string): { revisions: QuoteRevisionSnapshot[]; activity: SalesQuoteActivity[] } | undefined {
    const quote = this.db.prepare("SELECT status, revision, modified_date, created_by, external_reference, imported_from_export FROM rfq_quote WHERE id = ? AND seller_org_id = ?")
      .get(quoteId, orgId);
    if (!quote) return undefined;
    const activity = this.db.prepare(`
      SELECT changed_at, actor_name, kind, sku, previous_value, next_value FROM rfq_quote_activity
      WHERE quote_id = ? ORDER BY id DESC
    `).all(quoteId).map((row): SalesQuoteActivity => ({
      changedAt: row.changed_at as string,
      actorName: row.actor_name as string,
      kind: row.kind as SalesQuoteActivity["kind"],
      sku: row.sku as string | null,
      previousValue: row.previous_value as string | null,
      nextValue: row.next_value as string | null,
    }));
    return { revisions: this.readRevisions(quoteId, quote), activity };
  }

  listManagerContracts(managerId: string): RfqSeller["contracts"] {
    return this.db.prepare(`
      SELECT contract.id, contract.code, contract.name FROM rfq_user_contract AS assignment
      JOIN rfq_contract AS contract ON contract.id = assignment.contract_id
      WHERE assignment.user_id = ? ORDER BY contract.code
    `).all(managerId).map(row => ({
      id: row.id as string, code: row.code as string, name: row.name as string,
    }));
  }

  writeQuote(scope: SellerQuoteScope, quoteId: string, draft: QuoteDraftWrite, submit: boolean): QuoteWriteResult {
    return this.transaction(() => this.writeDraft(scope, quoteId, draft, submit));
  }

  private transaction<T>(write: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = write();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  private writeDraft(scope: SellerQuoteScope, quoteId: string, draft: QuoteDraftWrite, submit: boolean): QuoteWriteResult {
    const { prices, revision, excludedSkus } = draft;
    const quote = this.findRepQuote(scope, quoteId);
    if (!quote) return { kind: "missing" };
    if (quote.status !== "Draft") return { kind: "not-draft" };
    if (quote.revision !== revision) return { kind: "conflict" };
    const exceptions = this.db.prepare("SELECT sku FROM rfq_quote_exception WHERE quote_id = ?").all(quoteId).map(row => row.sku as string);
    if (excludedSkus.some(sku => !exceptions.includes(sku))) return { kind: "unknown-exception" };
    if (submit && exceptions.some(sku => !excludedSkus.includes(sku))) return { kind: "exceptions" };

    const lines = this.db.prepare(`
      SELECT detail.product_id, product.sku, detail.cost, detail.sell_price, price.ceiling_price_cents AS ceiling
      FROM rfq_quote_detail AS detail
      JOIN rfq_product AS product ON product.id = detail.product_id
      LEFT JOIN rfq_price_management AS price
        ON price.product_id = detail.product_id AND price.contract_id = ? AND price.org_id = ?
      WHERE detail.quote_id = ?
    `).all(quote.contract_id, scope.orgId, quoteId);
    if ((submit && !lines.length) || lines.length !== prices.size || lines.some(line => !prices.has(line.product_id as string))) {
      return { kind: "incomplete" };
    }
    if (submit) {
      for (const line of lines) {
        const sku = line.sku as string;
        const ceiling = line.ceiling as number | null;
        const price = prices.get(line.product_id as string)!;
        if (price.costCents === null || price.sellPriceCents === null) return { kind: "incomplete" };
        if (ceiling === null) return { kind: "unavailable", sku };
        if (price.sellPriceCents > ceiling) return { kind: "above-ceiling", sku, ceiling };
      }
    }

    this.saveRevision(quoteId, quote.revision === 0 ? quote.created_by as string : null);
    const update = this.db.prepare(`
      UPDATE rfq_quote_detail SET cost_setter_id = CASE WHEN $cost IS NULL THEN NULL
        WHEN cost IS NOT $cost THEN $managerId ELSE cost_setter_id END,
        cost = $cost, sell_price = $sell
      WHERE quote_id = $quoteId AND product_id = $productId
    `);
    for (const line of prices.values()) {
      update.run({ $cost: line.costCents, $sell: line.sellPriceCents, $managerId: scope.managerId, $quoteId: quoteId, $productId: line.productId });
    }
    for (const line of lines) {
      const price = prices.get(line.product_id as string)!;
      const sku = line.sku as string;
      if (line.cost !== price.costCents) this.recordActivity(quoteId, scope.managerId, "cost", sku, line.cost as number | null, price.costCents);
      if (line.sell_price !== price.sellPriceCents) {
        this.recordActivity(quoteId, scope.managerId, "sell-price", sku, line.sell_price as number | null, price.sellPriceCents);
      }
    }
    const markException = this.db.prepare("UPDATE rfq_quote_exception SET excluded = ? WHERE quote_id = ? AND sku = ?");
    for (const sku of exceptions) markException.run(Number(excludedSkus.includes(sku)), quoteId, sku);
    this.db.prepare(`UPDATE rfq_quote SET status = $status, revision = revision + 1, modified_date = CURRENT_TIMESTAMP,
      submitted_date = CASE WHEN $status = 'Submitted' THEN CURRENT_TIMESTAMP ELSE submitted_date END WHERE id = $id`)
      .run({ $status: submit ? "Submitted" : "Draft", $id: quoteId });
    if (!submit) this.saveRevision(quoteId, scope.managerId);
    else this.recordActivity(quoteId, scope.managerId, "status", null, "Draft", "Submitted");
    return { kind: "saved" };
  }

  private recordActivity(quoteId: string, actorId: string, kind: SalesQuoteActivity["kind"], sku: string | null,
    previous: string | number | null, next: string | number | null): void {
    this.db.prepare(`
      INSERT INTO rfq_quote_activity (quote_id, actor_name, kind, sku, previous_value, next_value)
      SELECT ?, name, ?, ?, ?, ? FROM users WHERE id = ?
    `).run(quoteId, kind, sku, previous === null ? null : String(previous), next === null ? null : String(next), actorId);
  }

  private findRepQuote(scope: SellerQuoteScope, quoteId: string) {
    return this.db.prepare(`
      SELECT quote.status, quote.contract_id, quote.revision, quote.modified_date, quote.created_by, quote.external_reference, quote.imported_from_export
      FROM rfq_quote AS quote
      JOIN users AS manager ON manager.id = quote.seller_rep_id AND manager.organization_id = quote.seller_org_id
      JOIN user_roles ON user_roles.user_id = manager.id
      JOIN roles ON roles.id = user_roles.role_id AND roles.name = 'sales-rep'
      WHERE quote.id = ? AND quote.seller_org_id = ? AND manager.id = ? AND manager.active = 1
    `).get(quoteId, scope.orgId, scope.managerId);
  }

  private readRevisionLines(quoteId: string): Pick<QuoteRevisionSnapshot, "products" | "exceptions"> {
    const products = this.db.prepare(`
      SELECT product.sku, COALESCE(detail.description_snapshot, product.description) AS description, detail.quantity, detail.cost AS costCents,
        detail.sell_price AS sellPriceCents, detail.list_price AS listPriceCents, detail.ceiling_price AS ceilingPriceCents
      FROM rfq_quote_detail AS detail JOIN rfq_product AS product ON product.id = detail.product_id
      WHERE detail.quote_id = ? ORDER BY detail.line_number NULLS LAST, product.sku
    `).all(quoteId) as unknown as QuoteRevisionSnapshot["products"];
    const exceptions = this.db.prepare(`SELECT sku, quantity, excluded, description_snapshot, notes, cost, sell_price, reason
      FROM rfq_quote_exception WHERE quote_id = ? ORDER BY line_number NULLS LAST, sku`)
      .all(quoteId).map(row => ({
        sku: row.sku as string, quantity: row.quantity as number, excluded: row.excluded === 1,
        description: row.description_snapshot as string | null, notes: row.notes as string | null,
        costCents: row.cost as number | null, sellPriceCents: row.sell_price as number | null,
        reason: row.reason as SellerQuoteListItem["exceptions"][number]["reason"],
      }));
    return { products, exceptions };
  }

  private saveRevision(quoteId: string, savedById: string | null): void {
    this.db.prepare(`
      INSERT INTO rfq_quote_revision (quote_id, revision, saved_at, saved_by_id, saved_by_name, snapshot)
      SELECT id, revision, modified_date, ?, (SELECT name FROM users WHERE id = ?), ?
      FROM rfq_quote WHERE id = ?
      ON CONFLICT(quote_id, revision) DO NOTHING
    `).run(savedById, savedById, JSON.stringify(this.readRevisionLines(quoteId)), quoteId);
  }

  listRevisions(scope: SellerQuoteScope, quoteId: string): QuoteRevisionSnapshot[] | undefined {
    const quote = this.findRepQuote(scope, quoteId);
    return quote ? this.readRevisions(quoteId, quote) : undefined;
  }

  private readRevisions(quoteId: string, quote: Record<string, SQLOutputValue>): QuoteRevisionSnapshot[] {
    const revisions = this.db.prepare(`
      SELECT revision, saved_at, saved_by_id, saved_by_name, snapshot
      FROM rfq_quote_revision WHERE quote_id = ? ORDER BY revision DESC
    `).all(quoteId).map((row): Omit<QuoteRevisionSnapshot, "workedManagers"> => ({
      revision: row.revision as number,
      savedAt: row.saved_at as string,
      savedBy: typeof row.saved_by_id === "string" && typeof row.saved_by_name === "string"
        ? { id: row.saved_by_id, name: row.saved_by_name } : null,
      ...(JSON.parse(row.snapshot as string) as Pick<QuoteRevisionSnapshot, "products" | "exceptions">),
    }));
    if (quote.status === "Draft" && !revisions.some(item => item.revision === quote.revision)) {
      const creator = quote.revision === 0 ? this.db.prepare("SELECT name FROM users WHERE id = ?").get(quote.created_by) : undefined;
      revisions.unshift({
        revision: quote.revision as number, savedAt: quote.modified_date as string,
        savedBy: typeof creator?.name === "string" ? { id: quote.created_by as string, name: creator.name } : null,
        ...this.readRevisionLines(quoteId),
      });
    }
    const managers = new Map<string, { id: string; name: string }>();
    return revisions.reverse().map(snapshot => {
      if (snapshot.savedBy && (snapshot.revision > 0 || (quote.external_reference !== null && quote.imported_from_export === 0))) {
        managers.set(snapshot.savedBy.id, snapshot.savedBy);
      }
      return { ...snapshot, workedManagers: Array.from(managers.values()) };
    }).reverse();
  }

  private listQuotes<Product extends GovernmentQuoteProduct>(
    orgId: string, options: ListGovernmentQuotesOptions, sellerView = false, sales = false, repId?: string,
  ): Page<Omit<GovernmentQuoteListItem, "products"> & { products: Product[] }> & { summary?: SalesQuoteSummary } {
    const { page, pageSize, offset } = resolvePagination(options);
    const params = {
      $orgId: orgId,
      ...(repId === undefined ? {} : { $repId: repId }),
      $contractId: options.contractId ?? null,
      $status: options.status ?? null,
      $assignment: options.assignment ?? null,
      $search: options.search?.trim().toLowerCase() ?? "",
    };
    const scope = repId !== undefined
      ? "quote.seller_org_id = $orgId AND quote.seller_rep_id = $repId"
      : sellerView ? "quote.seller_org_id = $orgId" : "quote.gov_org_id = $orgId";
    const linePrices = !sellerView
      ? "'sellPriceCents', CASE WHEN quote.status <> 'Draft' THEN detail.sell_price END"
      : `'sellPriceCents', detail.sell_price,
          'costCents', detail.cost,
          'costSetter', CASE WHEN setter.id IS NOT NULL THEN json_object('id', setter.id, 'name', setter.name) END,
          'listPriceCents', detail.list_price, 'ceilingPriceCents', detail.ceiling_price,
          'currentListPriceCents', current_price.list_price_cents,
          'currentCeilingPriceCents', current_price.ceiling_price_cents,
          'createdDate', detail.created_date, 'notes', detail.notes`;
    const matching = `
      FROM rfq_quote AS quote
      JOIN rfq_contract AS contract ON contract.id = quote.contract_id
      JOIN organizations AS agency ON agency.id = quote.gov_org_id
      JOIN organizations AS seller ON seller.id = quote.seller_org_id
      LEFT JOIN users AS buyer ON buyer.id = quote.gov_user_id
      JOIN users AS creator ON creator.id = quote.created_by
      WHERE ${scope}
        AND ($contractId IS NULL OR quote.contract_id = $contractId)
        AND ($status IS NULL OR quote.status = $status)
        AND ($assignment IS NULL
          OR ($assignment = 'assigned' AND quote.seller_rep_id IS NOT NULL)
          OR ($assignment = 'unassigned' AND quote.seller_rep_id IS NULL))
        AND ($search = ''
          OR instr(lower(quote.id), $search) > 0
          OR instr(lower(quote.status), $search) > 0
          OR instr(lower(contract.code), $search) > 0
          OR instr(lower(contract.name), $search) > 0
          OR instr(lower(seller.name), $search) > 0
          OR instr(lower(agency.name), $search) > 0
          OR instr(lower(buyer.name), $search) > 0
          OR instr(lower(creator.name), $search) > 0
          OR instr(quote.created_date, $search) > 0
          OR instr(quote.modified_date, $search) > 0
          ${!sellerView ? "" : `OR instr(lower(COALESCE(quote.external_reference, '')), $search) > 0
            OR EXISTS (SELECT 1 FROM rfq_quote_exception WHERE quote_id = quote.id AND instr(lower(sku), $search) > 0)`}
          OR EXISTS (
            SELECT 1 FROM rfq_quote_detail AS detail
            JOIN rfq_product AS product ON product.id = detail.product_id
            WHERE detail.quote_id = quote.id AND (
              instr(lower(product.sku), $search) > 0
              OR instr(lower(COALESCE(detail.description_snapshot, product.description)), $search) > 0
              OR instr(lower(product.manufacturer), $search) > 0
              OR instr(lower(product.category), $search) > 0
            )
          )
        )
    `;
    const { total } = this.db.prepare(`SELECT COUNT(*) AS total ${matching}`).get(params) as { total: number };
    const rows = this.db.prepare(`
      SELECT quote.*, contract.code AS contract_code, contract.name AS contract_name,
        ${!sellerView ? "" : `(SELECT COUNT(*) FROM rfq_quote_revision WHERE quote_id = quote.id) AS revision_count,
        (SELECT json_group_array(json_object(
          'sku', sku, 'quantity', quantity, 'excluded', json(CASE excluded WHEN 1 THEN 'true' ELSE 'false' END),
          'description', description_snapshot, 'notes', notes, 'costCents', cost, 'sellPriceCents', sell_price, 'reason', reason
        ) ORDER BY line_number NULLS LAST, sku) FROM rfq_quote_exception WHERE quote_id = quote.id) AS exceptions,
        (SELECT name FROM users WHERE id = quote.seller_rep_id) AS seller_rep_name,`}
        agency.name AS agency_name, seller.name AS seller_name, buyer.name AS buyer_name, creator.name AS creator_name,
        ${sales ? `(SELECT json_group_array(name ORDER BY name COLLATE NOCASE) FROM (
          SELECT revision.saved_by_name AS name FROM rfq_quote_revision AS revision
          WHERE revision.quote_id = quote.id AND revision.saved_by_name IS NOT NULL
            AND (revision.revision > 0 OR (quote.external_reference IS NOT NULL AND quote.imported_from_export = 0))
          UNION
          SELECT activity.actor_name FROM rfq_quote_activity AS activity
          WHERE activity.quote_id = quote.id AND (activity.kind IN ('cost', 'sell-price')
            OR (activity.kind = 'status' AND activity.next_value = 'Submitted'))
          UNION
          SELECT setter.name FROM rfq_quote_detail AS detail
          JOIN users AS setter ON setter.id = detail.cost_setter_id
          WHERE detail.quote_id = quote.id
        )) AS manager_names,` : ""}
        (SELECT json_group_array(json_object(
          'id', product.id, 'sku', product.sku, 'description', COALESCE(detail.description_snapshot, product.description),
          'manufacturer', product.manufacturer, 'category', product.category, 'quantity', detail.quantity,
          ${linePrices}
        ) ORDER BY detail.line_number NULLS LAST, product.sku)
          FROM rfq_quote_detail AS detail
          JOIN rfq_product AS product ON product.id = detail.product_id
          ${!sellerView ? "" : `
            LEFT JOIN users AS setter ON setter.id = detail.cost_setter_id
            LEFT JOIN rfq_price_management AS current_price ON current_price.product_id = detail.product_id
              AND current_price.contract_id = quote.contract_id AND current_price.org_id = quote.seller_org_id
          `}
          WHERE detail.quote_id = quote.id
        ) AS products
      ${matching}
      ORDER BY quote.created_date DESC, quote.id DESC
      LIMIT $limit OFFSET $offset
    `).all({ ...params, $limit: pageSize, $offset: offset });

    const items = rows.map(row => ({
      id: row.id as string,
      status: row.status as QuoteStatus,
      createdDate: row.created_date as string,
      modifiedDate: row.modified_date as string,
      submittedDate: row.submitted_date as string | null,
      closedDate: row.closed_date as string | null,
      createdBy: { id: row.created_by as string, name: row.creator_name as string },
      contract: { id: row.contract_id as string, code: row.contract_code as string, name: row.contract_name as string },
      governmentUser: typeof row.gov_user_id === "string" ? { id: row.gov_user_id, name: row.buyer_name as string } : null,
      governmentOrganization: { id: row.gov_org_id as string, name: row.agency_name as string },
      sellerOrganization: { id: row.seller_org_id as string, name: row.seller_name as string },
      products: JSON.parse(row.products as string) as Product[],
      ...(!sellerView ? {} : {
        revision: row.revision as number,
        revisionCount: Number(row.revision_count) || (row.status === "Draft" ? 1 : 0),
        externalReference: row.external_reference as string | null,
        importedFromExport: row.imported_from_export === 1,
        sellerRep: typeof row.seller_rep_id === "string" ? { id: row.seller_rep_id, name: row.seller_rep_name as string } : null,
        exceptions: JSON.parse(row.exceptions as string) as SellerQuoteListItem["exceptions"],
      }),
      ...(sales ? { managerNames: JSON.parse(row.manager_names as string) as string[] } : {}),
    }));
    return { items, page, pageSize, total, ...(sales && { summary: this.summarizeQuotes(matching, params) }) };
  }

  private summarizeQuotes(matching: string, params: Record<string, string | null>): SalesQuoteSummary {
    const rows = this.db.prepare(`
      WITH matching_quotes AS (
        SELECT quote.id, quote.status, quote.contract_id, quote.seller_org_id ${matching}
      )
      SELECT quote.id, quote.status, detail.quantity, detail.cost, detail.sell_price, price.ceiling_price_cents AS ceiling
      FROM matching_quotes AS quote
      LEFT JOIN rfq_quote_detail AS detail ON detail.quote_id = quote.id
      LEFT JOIN rfq_price_management AS price ON price.org_id = quote.seller_org_id
        AND price.contract_id = quote.contract_id AND price.product_id = detail.product_id
    `).iterate(params);
    const counts: SalesQuoteSummary["counts"] = { Draft: 0, Submitted: 0, Won: 0, Lost: 0 };
    const quotes = new Map<string, { complete: boolean; cost: bigint; sell: bigint; over: boolean; unavailable: boolean }>();
    for (const row of rows) {
      const id = row.id as string;
      let quote = quotes.get(id);
      if (!quote) {
        counts[row.status as QuoteStatus]++;
        quote = { complete: true, cost: 0n, sell: 0n, over: false, unavailable: false };
        quotes.set(id, quote);
      }
      if (row.quantity !== null) {
        quote.unavailable ||= row.ceiling === null;
        quote.over ||= typeof row.sell_price === "number" && typeof row.ceiling === "number" && row.sell_price > row.ceiling;
      }
      if (typeof row.cost !== "number" || typeof row.sell_price !== "number" || typeof row.quantity !== "number") {
        quote.complete = false;
      } else {
        quote.cost += BigInt(row.cost) * BigInt(row.quantity);
        quote.sell += BigInt(row.sell_price) * BigInt(row.quantity);
      }
    }
    let cost = 0n, sell = 0n, pricedQuotes = 0, aboveCeiling = 0, unavailable = 0;
    for (const quote of quotes.values()) {
      if (quote.over) aboveCeiling++;
      if (quote.unavailable) unavailable++;
      if (quote.complete) {
        pricedQuotes++;
        cost += quote.cost;
        sell += quote.sell;
      }
    }
    return { counts, pricedQuotes, aboveCeiling, unavailable, costCents: String(cost), sellCents: String(sell), profitCents: String(sell - cost) };
  }
}
