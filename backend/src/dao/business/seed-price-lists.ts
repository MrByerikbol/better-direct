import { readFileSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
import { parse } from "csv-parse/sync";

interface ContractSeed {
  code: string;
  name: string;
  description: string;
  program_manager: string;
}

interface PriceListRow {
  sku: string;
  description: string;
  manufacturer: string;
  category: string;
  list_price: string;
  ceiling_price: string;
}

export function priceInCents(value: string, item: string): number {
  const parts = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  const cents = parts ? Number(parts[1] + (parts[2] ?? "").padEnd(2, "0")) : NaN;
  if (!Number.isSafeInteger(cents)) throw new Error(`Invalid price for ${item}: ${value}`);
  return cents;
}

export function readSeedPriceList(seedDirectory: URL, contractCode: string): PriceListRow[] {
  const file = new URL(`price-lists/${contractCode}.csv`, seedDirectory);
  return parse(readFileSync(file, "utf8"), {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true,
  }) as PriceListRow[];
}

export function seedPriceLists(db: DatabaseSync, seedDirectory: URL, sellerId: string): void {
  const contracts = JSON.parse(readFileSync(new URL("contracts.json", seedDirectory), "utf8")) as ContractSeed[];
  const insertContract = db.prepare(`
    INSERT INTO rfq_contract (id, code, name, description, program_manager_id)
    VALUES (?, ?, ?, ?, (SELECT id FROM users WHERE id = ?))
    ON CONFLICT(code) DO NOTHING
  `);
  const insertProduct = db.prepare(`
    INSERT INTO rfq_product (id, sku, description, manufacturer, category)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(sku) DO NOTHING
  `);
  const insertPrice = db.prepare(`
    INSERT INTO rfq_price_management (contract_id, product_id, org_id, list_price_cents, ceiling_price_cents)
    VALUES (
      (SELECT id FROM rfq_contract WHERE code = ?),
      (SELECT id FROM rfq_product WHERE sku = ?), ?, ?, ?
    )
    ON CONFLICT(contract_id, product_id, org_id) DO NOTHING
  `);

  db.exec("BEGIN IMMEDIATE");
  try {
    const seedId = `price-lists:${sellerId}`;
    if (db.prepare("SELECT 1 FROM applied_seeds WHERE id = ?").get(seedId)) {
      db.exec("COMMIT");
      return;
    }
    if (!db.prepare("SELECT 1 FROM organizations WHERE id = ? AND type = 'seller'").get(sellerId)) {
      throw new Error(`Price-list seed requires a seller organization with ID ${sellerId}.`);
    }

    for (const contract of contracts) {
      const rows = readSeedPriceList(seedDirectory, contract.code);
      insertContract.run(contract.code, contract.code, contract.name, contract.description, contract.program_manager);

      for (const row of rows) {
        const sku = row.sku.trim().toUpperCase();
        const item = `${contract.code}/${sku}`;
        const listPrice = row.list_price === "" ? null : priceInCents(row.list_price, item);
        const ceilingPrice = priceInCents(row.ceiling_price, item);
        insertProduct.run(sku, sku, row.description, row.manufacturer, row.category);
        insertPrice.run(contract.code, sku, sellerId, listPrice, ceilingPrice);
      }
    }
    db.prepare("INSERT INTO applied_seeds (id) VALUES (?)").run(seedId);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
