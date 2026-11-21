import type { DatabaseSync } from "node:sqlite";

function replaceConstraint(db: DatabaseSync, table: "rfq_quote" | "rfq_quote_exception", pattern: RegExp, definition: string): void {
  const schema = db.prepare("SELECT sql FROM sqlite_schema WHERE name = ? AND type = 'table'").get(table)?.sql;
  if (typeof schema !== "string") throw new Error(`Missing table ${table}.`);
  const amended = schema.replace(pattern, definition);
  if (amended !== schema) {
    const temporary = `${table}_migration`;
    db.exec("PRAGMA foreign_keys = OFF");
    try {
      db.exec("BEGIN IMMEDIATE");
      const replacement = amended.replace(/^CREATE TABLE\s+(?:"[^"]+"|\w+)/i, `CREATE TABLE ${temporary}`);
      if (!replacement.startsWith(`CREATE TABLE ${temporary}`)) throw new Error(`Unexpected schema for ${table}.`);
      db.exec(replacement);
      db.exec(`INSERT INTO ${temporary} SELECT * FROM ${table}`);
      db.exec(`DROP TABLE ${table}`);
      db.exec(`ALTER TABLE ${temporary} RENAME TO ${table}`);
      if (db.prepare("PRAGMA foreign_key_check").get()) throw new Error("Quote migration would break foreign keys.");
      db.exec("COMMIT");
    } catch (error) {
      if (db.isTransaction) db.exec("ROLLBACK");
      throw error;
    } finally {
      db.exec("PRAGMA foreign_keys = ON");
    }
  }
}

export function migrateQuoteExportSchema(db: DatabaseSync): void {
  replaceConstraint(db, "rfq_quote", /\bgov_user_id\s+TEXT\s+NOT\s+NULL\b/i, "gov_user_id TEXT");
  replaceConstraint(db, "rfq_quote_exception", /\bquantity\s*>\s*0\b/i, "quantity >= 0");
  const columns = {
    rfq_quote: {
      seller_rep_id: "TEXT REFERENCES users(id)",
      submitted_date: "TEXT",
      closed_date: "TEXT",
      imported_from_export: "INTEGER NOT NULL DEFAULT 0 CHECK (imported_from_export IN (0, 1))",
    },
    rfq_quote_detail: {
      line_number: "INTEGER",
      description_snapshot: "TEXT",
      notes: "TEXT",
    },
    rfq_quote_exception: {
      reason: "TEXT NOT NULL DEFAULT 'off-contract' CHECK (reason IN ('off-contract', 'zero-quantity'))",
      line_number: "INTEGER",
      description_snapshot: "TEXT",
      notes: "TEXT",
      cost: "INTEGER CHECK (cost >= 0)",
      sell_price: "INTEGER CHECK (sell_price >= 0)",
    },
  };
  for (const [table, additions] of Object.entries(columns)) {
    const present = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map(column => column.name));
    for (const [name, definition] of Object.entries(additions)) {
      if (!present.has(name)) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
        if (name === "imported_from_export") {
          db.exec("UPDATE rfq_quote SET imported_from_export = 1 WHERE seller_rep_id IS NOT NULL");
        }
      }
    }
  }
}
