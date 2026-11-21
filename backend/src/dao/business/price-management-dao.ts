import type { DatabaseSync } from "node:sqlite";
import type { ManagedPrice, ManagedPriceListItem, PriceKey, PriceOptions } from "../../domain/business/managed-price.ts";
import { resolvePagination } from "../../domain/pagination.ts";
import type { Page, PaginationOptions } from "../../domain/pagination.ts";

export interface ListPricesOptions extends PaginationOptions {
  search?: string;
  contractId?: string;
}

export interface PriceManagementDao {
  list(orgId: string, options?: ListPricesOptions, managerId?: string): Page<ManagedPriceListItem>;
  options(managerId?: string): PriceOptions;
  contracts(managerId?: string): PriceOptions["contracts"];
  isAssigned(userId: string, contractId: string): boolean;
  create(orgId: string, price: ManagedPrice): "created" | "duplicate" | "missing-reference";
  update(orgId: string, price: ManagedPrice): boolean;
  delete(orgId: string, key: PriceKey): boolean;
}

export class SqlitePriceManagementDao implements PriceManagementDao {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  contracts(managerId?: string): PriceOptions["contracts"] {
    return this.db.prepare(`
      SELECT id, code, name FROM rfq_contract
      WHERE (? IS NULL OR id IN (SELECT contract_id FROM rfq_user_contract WHERE user_id = ?))
      ORDER BY code
    `).all(managerId ?? null, managerId ?? null)
      .map(row => ({ id: row.id as string, code: row.code as string, name: row.name as string }));
  }

  isAssigned(userId: string, contractId: string): boolean {
    return Boolean(this.db.prepare("SELECT 1 FROM rfq_user_contract WHERE user_id = ? AND contract_id = ?").get(userId, contractId));
  }

  options(managerId?: string): PriceOptions {
    const products = this.db.prepare("SELECT id, sku, description FROM rfq_product ORDER BY sku").all();
    return {
      contracts: this.contracts(managerId),
      products: products.map(row => ({ id: row.id as string, sku: row.sku as string, description: row.description as string })),
    };
  }

  list(orgId: string, options: ListPricesOptions = {}, managerId?: string): Page<ManagedPriceListItem> {
    const { page, pageSize, offset } = resolvePagination(options);
    const filters = {
      $orgId: orgId,
      $managerId: managerId ?? null,
      $contractId: options.contractId ?? null,
      $search: options.search?.trim().toLowerCase() ?? "",
    };
    const matching = `
      FROM rfq_price_management AS prices
      JOIN rfq_contract AS contracts ON contracts.id = prices.contract_id
      JOIN rfq_product AS products ON products.id = prices.product_id
      WHERE prices.org_id = $orgId AND ($contractId IS NULL OR prices.contract_id = $contractId)
        AND ($managerId IS NULL OR prices.contract_id IN (
          SELECT contract_id FROM rfq_user_contract WHERE user_id = $managerId
        ))
        AND ($search = '' OR instr(lower(contracts.code), $search) > 0
          OR instr(lower(contracts.name), $search) > 0
          OR instr(lower(products.sku), $search) > 0
          OR instr(lower(products.description), $search) > 0
          OR instr(lower(products.manufacturer), $search) > 0
          OR instr(lower(products.category), $search) > 0)
    `;
    const { total } = this.db.prepare(`SELECT COUNT(*) AS total ${matching}`).get(filters) as { total: number };
    const rows = this.db.prepare(`
      SELECT prices.contract_id, prices.product_id, prices.list_price_cents, prices.ceiling_price_cents,
        contracts.code, contracts.name, products.sku, products.description, products.manufacturer, products.category
      ${matching}
      ORDER BY contracts.code, products.sku
      LIMIT $limit OFFSET $offset
    `).all({ ...filters, $limit: pageSize, $offset: offset });

    const items = rows.map((row): ManagedPriceListItem => ({
      contractId: row.contract_id as string,
      productId: row.product_id as string,
      listPriceCents: row.list_price_cents as number | null,
      ceilingPriceCents: row.ceiling_price_cents as number,
      contractCode: row.code as string,
      contractName: row.name as string,
      sku: row.sku as string,
      description: row.description as string,
      manufacturer: row.manufacturer as string,
      category: row.category as string,
    }));
    return { items, page, pageSize, total };
  }

  create(orgId: string, price: ManagedPrice): "created" | "duplicate" | "missing-reference" {
    try {
      const result = this.db.prepare(`
        INSERT INTO rfq_price_management (org_id, contract_id, product_id, list_price_cents, ceiling_price_cents)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(contract_id, product_id, org_id) DO NOTHING
      `).run(orgId, price.contractId, price.productId, price.listPriceCents, price.ceilingPriceCents);
      return result.changes === 1 ? "created" : "duplicate";
    } catch (error) {
      if (error instanceof Error && "errcode" in error && error.errcode === 787) return "missing-reference";
      throw error;
    }
  }

  update(orgId: string, price: ManagedPrice): boolean {
    return this.db.prepare(`
      UPDATE rfq_price_management SET list_price_cents = ?, ceiling_price_cents = ?
      WHERE org_id = ? AND contract_id = ? AND product_id = ?
    `).run(price.listPriceCents, price.ceilingPriceCents, orgId, price.contractId, price.productId).changes === 1;
  }

  delete(orgId: string, key: PriceKey): boolean {
    return this.db.prepare(`
      DELETE FROM rfq_price_management WHERE org_id = ? AND contract_id = ? AND product_id = ?
    `).run(orgId, key.contractId, key.productId).changes === 1;
  }
}
