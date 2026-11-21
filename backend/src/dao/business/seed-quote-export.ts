import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
import { parse } from "csv-parse/sync";
import { quoteStatuses } from "../../domain/business/rfq-quote.ts";
import { priceInCents, readSeedPriceList } from "./seed-price-lists.ts";

interface SeedUser {
  id: string;
  name: string;
  email: string;
  active: boolean;
}

function readInteger(value: string, label: string, minimum = 1): number {
  const number = /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(number) || number < minimum) throw new Error(`Invalid ${label}: ${value}`);
  return number;
}

function exportedPrice(value: string, label: string): number {
  return priceInCents(value.replace(/^\$/, "").replaceAll(",", ""), label);
}

export function seedQuoteExport(db: DatabaseSync, seedDirectory: URL, sellerId: string): void {
  const seedId = `quotes-export:${sellerId}`;
  if (db.prepare("SELECT 1 FROM applied_seeds WHERE id = ?").get(seedId)) return;
  const rows = parse(readFileSync(new URL("quotes-export.csv", seedDirectory), "utf8"), {
    columns: true, skip_empty_lines: true, trim: true, bom: true,
  }) as Record<string, string>[];
  const users = JSON.parse(readFileSync(new URL("users.json", seedDirectory), "utf8")) as SeedUser[];
  const reps = new Map(users.map(user => [user.name, user]));
  const quotes = new Map<string, typeof rows>();
  for (const row of rows) {
    const quote = quotes.get(row["Quote #"]);
    if (quote) quote.push(row);
    else quotes.set(row["Quote #"], [row]);
  }
  const contracts = new Map([...new Set(rows.map(row => row.Contract))].map(code => {
    const entries = new Map(readSeedPriceList(seedDirectory, code).map(row => [row.sku.trim().toUpperCase(), row]));
    return [code, entries];
  }));

  db.exec("BEGIN IMMEDIATE");
  try {
    const seedApplied = db.prepare("SELECT 1 FROM applied_seeds WHERE id = ?");
    if (seedApplied.get(seedId)) {
      db.exec("COMMIT");
      return;
    }
    const findQuote = db.prepare("SELECT 1 FROM rfq_quote WHERE id = ?");
    const findContract = db.prepare("SELECT id FROM rfq_contract WHERE code = ?");
    const findProduct = db.prepare("SELECT id FROM rfq_product WHERE sku = ?");
    const findAgency = db.prepare("SELECT id FROM organizations WHERE type = 'buyer' AND name = ? COLLATE NOCASE ORDER BY id LIMIT 1");
    const findRep = db.prepare("SELECT id FROM users WHERE organization_id = ? AND (id = ? OR email = ?) ORDER BY (id = ?) DESC LIMIT 1");
    const insertAgency = db.prepare("INSERT INTO organizations (id, name, type) VALUES (?, ?, 'buyer') ON CONFLICT(id) DO NOTHING");
    const insertRep = db.prepare(`
      INSERT INTO users (id, name, email, password_hash, active, organization_id) VALUES (?, ?, ?, '!', ?, ?)
      ON CONFLICT DO NOTHING
    `);
    const insertQuote = db.prepare(`
      INSERT INTO rfq_quote (id, status, created_date, modified_date, created_by, contract_id, gov_org_id,
        seller_org_id, external_reference, seller_rep_id, submitted_date, closed_date, imported_from_export)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    const insertLine = db.prepare(`
      INSERT INTO rfq_quote_detail (quote_id, product_id, quantity, cost, sell_price, list_price, ceiling_price,
        created_date, line_number, description_snapshot, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertException = db.prepare(`
      INSERT INTO rfq_quote_exception (quote_id, sku, quantity, cost, sell_price, line_number, description_snapshot, notes, reason)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const [id, lines] of quotes) {
      if (findQuote.get(id)) continue;
      const header = lines[0];
      if (!id || !quoteStatuses.some(status => status === header.Status) || !header.Agency || !header.Created ||
          lines.some(line => ["RFQ #", "Agency", "Contract", "Rep", "Status", "Created", "Submitted", "Closed"]
            .some(key => line[key] !== header[key]))) {
        throw new Error(`Inconsistent quote header: ${id}`);
      }
      const contract = findContract.get(header.Contract);
      const entries = contracts.get(header.Contract);
      const rep = reps.get(header.Rep);
      if (!contract || !entries || !rep) throw new Error(`Unknown contract or rep in ${id}.`);
      insertRep.run(rep.id, rep.name, rep.email, Number(rep.active), sellerId);
      const sellerRep = findRep.get(sellerId, rep.id, rep.email, rep.id);
      if (!sellerRep) throw new Error(`Could not resolve the seller rep for ${id}.`);
      const agencyId = findAgency.get(header.Agency)?.id as string | undefined ??
        `agency-${createHash("sha256").update(header.Agency.toLowerCase()).digest("hex").slice(0, 24)}`;
      if (!findAgency.get(header.Agency)) insertAgency.run(agencyId, header.Agency);

      const submitted = header.Submitted || null;
      const closed = header.Closed || null;
      insertQuote.run(id, header.Status, header.Created, closed ?? submitted ?? header.Created, sellerRep.id,
        contract.id, agencyId, sellerId, header["RFQ #"] || null, sellerRep.id, submitted, closed);

      for (const line of lines) {
        const sku = line.SKU.trim().toUpperCase();
        if (!sku) throw new Error(`Missing SKU on ${id}.`);
        const label = `${id}/${sku}`;
        const quantity = readInteger(line.Qty, `quantity on ${label}`, 0);
        const lineNumber = readInteger(line.Line, `line number on ${label}`);
        const cost = exportedPrice(line["Unit Cost"], label);
        const sell = exportedPrice(line["Unit Price"], label);
        if (BigInt(quantity) * BigInt(sell) !== BigInt(exportedPrice(line["Ext Price"], label))) {
          throw new Error(`Extended price does not match quantity × sell price on ${label}.`);
        }
        const catalog = entries.get(sku);
        const notes = line.Notes || null;
        if (!catalog || quantity === 0) {
          insertException.run(id, sku, quantity, cost, sell, lineNumber, line.Description, notes, quantity === 0 ? "zero-quantity" : "off-contract");
          continue;
        }
        const product = findProduct.get(sku);
        if (!product) throw new Error(`Missing catalog product for ${label}.`);
        const list = catalog.list_price === "" ? null : priceInCents(catalog.list_price, label);
        insertLine.run(id, product.id, quantity, cost, sell, list, priceInCents(catalog.ceiling_price, label),
          header.Created, lineNumber, line.Description, notes);
      }
    }
    db.prepare("INSERT INTO applied_seeds (id) VALUES (?)").run(seedId);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
