import type { ListPricesOptions, PriceManagementDao } from "../../dao/business/price-management-dao.ts";
import type { ManagedPrice, ManagedPriceListItem, PriceKey, PriceOptions } from "../../domain/business/managed-price.ts";
import type { Page } from "../../domain/pagination.ts";

export interface PriceManagementService {
  list(scope: PriceScope, options?: ListPricesOptions): Page<ManagedPriceListItem>;
  options(scope: PriceScope): PriceOptions;
  contracts(): PriceOptions["contracts"];
  create(scope: PriceScope, input: unknown): ManagedPrice;
  update(scope: PriceScope, input: unknown): ManagedPrice;
  delete(scope: PriceScope, input: unknown): void;
}

interface PriceScope {
  orgId: string;
  managerId?: string;
}

export class PriceManagementError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function readKey(input: unknown): PriceKey {
  const { contractId, productId } = (input ?? {}) as Record<string, unknown>;
  if (typeof contractId !== "string" || !contractId.trim() || typeof productId !== "string" || !productId.trim()) {
    throw new PriceManagementError(400, "Contract ID and product ID are required.");
  }
  return { contractId: contractId.trim(), productId: productId.trim() };
}

function isPrice(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function readPrice(input: unknown): ManagedPrice {
  const key = readKey(input);
  const { listPriceCents = null, ceilingPriceCents } = input as Record<string, unknown>;
  if (!isPrice(ceilingPriceCents) || (listPriceCents !== null && !isPrice(listPriceCents))) {
    throw new PriceManagementError(400, "Enter prices as nonnegative integer cents. List price can be null.");
  }
  return { ...key, listPriceCents, ceilingPriceCents };
}

export class DefaultPriceManagementService implements PriceManagementService {
  private readonly dao: PriceManagementDao;

  constructor(dao: PriceManagementDao) {
    this.dao = dao;
  }

  list(scope: PriceScope, options?: ListPricesOptions): Page<ManagedPriceListItem> {
    return this.dao.list(scope.orgId, options, scope.managerId);
  }

  options(scope: PriceScope): PriceOptions {
    return this.dao.options(scope.managerId);
  }

  contracts(): PriceOptions["contracts"] {
    return this.dao.contracts();
  }

  create(scope: PriceScope, input: unknown): ManagedPrice {
    const price = readPrice(input);
    this.checkAssignment(scope, price.contractId);
    const result = this.dao.create(scope.orgId, price);
    if (result === "duplicate") throw new PriceManagementError(409, "A price already exists for this contract and product.");
    if (result === "missing-reference") throw new PriceManagementError(404, "Contract or product not found.");
    return price;
  }

  update(scope: PriceScope, input: unknown): ManagedPrice {
    const price = readPrice(input);
    this.checkAssignment(scope, price.contractId);
    if (!this.dao.update(scope.orgId, price)) throw new PriceManagementError(404, "Price entry not found.");
    return price;
  }

  delete(scope: PriceScope, input: unknown): void {
    const key = readKey(input);
    this.checkAssignment(scope, key.contractId);
    if (!this.dao.delete(scope.orgId, key)) throw new PriceManagementError(404, "Price entry not found.");
  }

  private checkAssignment(scope: PriceScope, contractId: string): void {
    if (scope.managerId !== undefined && !this.dao.isAssigned(scope.managerId, contractId)) {
      throw new PriceManagementError(403, "This contract is not assigned to you.");
    }
  }
}
