import { randomBytes, scryptSync } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { createProductApi, productCreatePath, productListPath, productUpdatePath } from "./api/business/product-api.ts";
import { contractListPath, createContractApi } from "./api/business/contract-api.ts";
import { createPriceManagementApi, priceCreatePath, priceDeletePath, priceListPath, priceOptionsPath, priceUpdatePath } from "./api/business/price-management-api.ts";
import { createProgramManagerApi, programAssignPath, programContractsPath, programQuoteListPath, programRepsPath } from "./api/business/program-manager-api.ts";
import { createRfqApi, governmentRfqCreatePath, governmentRfqDecisionPath, governmentRfqListPath, governmentRfqProductsPath, governmentRfqSellersPath } from "./api/business/rfq-buyer-api.ts";
import { createSellerRfqApi, sellerRfqContractsPath, sellerRfqHistoryPath, sellerRfqListPath, sellerRfqSavePath, sellerRfqSubmitPath } from "./api/business/rfq-seller-api.ts";
import { createSalesManagerApi, salesManagerActivityPath, salesManagerListPath } from "./api/business/sales-manager-api.ts";
import { createAuthApi, loginPath } from "./api/core/auth-api.ts";
import { createOrganizationApi, organizationListPath } from "./api/core/organization-api.ts";
import { requireRoles } from "./api/core/require-roles.ts";
import { createRoleApi, roleListPath } from "./api/core/role-api.ts";
import { createUserApi, userCreatePath, userDeletePath, userListPath, userUpdatePath } from "./api/core/user-api.ts";
import { sendJson } from "./api/http-response.ts";
import { seedPriceLists } from "./dao/business/seed-price-lists.ts";
import { migrateQuoteExportSchema } from "./dao/business/migrate-quote-export-schema.ts";
import { seedQuoteExport } from "./dao/business/seed-quote-export.ts";
import { SqlitePriceManagementDao } from "./dao/business/price-management-dao.ts";
import { SqliteRfqDao } from "./dao/business/rfq-dao.ts";
import { SqliteAuthDao } from "./dao/core/auth-dao.ts";
import { SqliteOrganizationDao } from "./dao/core/organization-dao.ts";
import { SqliteRoleDao } from "./dao/core/role-dao.ts";
import { SqliteUserDao } from "./dao/core/user-dao.ts";
import type { Organization } from "./domain/core/organization.ts";
import type { Role, RoleName } from "./domain/core/role.ts";
import { DefaultPriceManagementService } from "./service/business/price-management-service.ts";
import { DefaultRfqService } from "./service/business/rfq-service.ts";
import { DefaultAuthService } from "./service/core/auth-service.ts";
import { DefaultOrganizationService } from "./service/core/organization-service.ts";
import { DefaultRoleService } from "./service/core/role-service.ts";
import { DefaultUserService } from "./service/core/user-service.ts";

const dataDirectory = new URL("../data/", import.meta.url);
mkdirSync(dataDirectory, { recursive: true });
const db = new DatabaseSync(new URL("larkfield.sqlite", dataDirectory));

db.exec(`
  CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('buyer', 'seller'))
  ) STRICT;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    active INTEGER NOT NULL CHECK (active IN (0, 1)),
    organization_id TEXT REFERENCES organizations(id)
  ) STRICT;

  CREATE TABLE IF NOT EXISTS roles (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL UNIQUE
  ) STRICT;

  CREATE TABLE IF NOT EXISTS user_roles (
    user_id TEXT NOT NULL REFERENCES users(id),
    role_id TEXT NOT NULL REFERENCES roles(id),
    PRIMARY KEY (user_id, role_id)
  ) STRICT;

  CREATE TABLE IF NOT EXISTS applied_seeds (
    id TEXT PRIMARY KEY NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS rfq_product (
    id TEXT PRIMARY KEY NOT NULL,
    sku TEXT NOT NULL COLLATE NOCASE UNIQUE,
    description TEXT NOT NULL,
    manufacturer TEXT NOT NULL,
    category TEXT NOT NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS rfq_contract (
    id TEXT PRIMARY KEY NOT NULL,
    code TEXT NOT NULL COLLATE NOCASE UNIQUE,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    program_manager_id TEXT REFERENCES users(id) ON DELETE SET NULL
  ) STRICT;

  CREATE TABLE IF NOT EXISTS rfq_price_management (
    contract_id TEXT NOT NULL REFERENCES rfq_contract(id),
    product_id TEXT NOT NULL REFERENCES rfq_product(id),
    org_id TEXT NOT NULL REFERENCES organizations(id),
    list_price_cents INTEGER CHECK (list_price_cents >= 0),
    ceiling_price_cents INTEGER NOT NULL CHECK (ceiling_price_cents >= 0),
    PRIMARY KEY (contract_id, product_id, org_id)
  ) STRICT;

  CREATE TABLE IF NOT EXISTS rfq_user_contract (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    contract_id TEXT NOT NULL REFERENCES rfq_contract(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, contract_id)
  ) STRICT;

  CREATE TABLE IF NOT EXISTS rfq_quote (
    id TEXT PRIMARY KEY NOT NULL,
    status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Submitted', 'Won', 'Lost')),
    created_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    modified_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by TEXT NOT NULL REFERENCES users(id),
    contract_id TEXT NOT NULL REFERENCES rfq_contract(id),
    gov_user_id TEXT REFERENCES users(id),
    gov_org_id TEXT NOT NULL REFERENCES organizations(id),
    seller_org_id TEXT NOT NULL REFERENCES organizations(id),
    revision INTEGER NOT NULL DEFAULT 0,
    external_reference TEXT
  ) STRICT;

  CREATE TABLE IF NOT EXISTS rfq_quote_detail (
    quote_id TEXT NOT NULL REFERENCES rfq_quote(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES rfq_product(id),
    -- Unit prices in integer USD cents.
    cost INTEGER CHECK (cost >= 0),
    cost_setter_id TEXT REFERENCES users(id),
    list_price INTEGER CHECK (list_price >= 0),
    ceiling_price INTEGER NOT NULL CHECK (ceiling_price >= 0),
    sell_price INTEGER CHECK (sell_price >= 0),
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    created_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (quote_id, product_id)
  ) STRICT;

  CREATE TABLE IF NOT EXISTS rfq_quote_exception (
    quote_id TEXT NOT NULL REFERENCES rfq_quote(id) ON DELETE CASCADE,
    sku TEXT COLLATE NOCASE NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity >= 0),
    excluded INTEGER NOT NULL DEFAULT 0 CHECK (excluded IN (0, 1)),
    PRIMARY KEY (quote_id, sku)
  ) STRICT;

  CREATE TABLE IF NOT EXISTS rfq_quote_revision (
    quote_id TEXT NOT NULL REFERENCES rfq_quote(id) ON DELETE CASCADE,
    revision INTEGER NOT NULL CHECK (revision >= 0),
    saved_at TEXT NOT NULL,
    saved_by_id TEXT,
    saved_by_name TEXT,
    snapshot TEXT NOT NULL CHECK (json_valid(snapshot)),
    PRIMARY KEY (quote_id, revision)
  ) STRICT;

  CREATE TABLE IF NOT EXISTS rfq_quote_activity (
    id INTEGER PRIMARY KEY,
    quote_id TEXT NOT NULL REFERENCES rfq_quote(id) ON DELETE CASCADE,
    changed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%f', 'now')),
    actor_name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('status', 'cost', 'sell-price')),
    sku TEXT,
    previous_value TEXT,
    next_value TEXT
  ) STRICT;
  CREATE INDEX IF NOT EXISTS rfq_quote_activity_quote ON rfq_quote_activity (quote_id, id);
`);

const quoteColumns = db.prepare("PRAGMA table_info(rfq_quote)").all();
if (!quoteColumns.some(column => column.name === "revision")) {
  db.exec("ALTER TABLE rfq_quote ADD COLUMN revision INTEGER NOT NULL DEFAULT 0");
}
if (!quoteColumns.some(column => column.name === "external_reference")) {
  db.exec("ALTER TABLE rfq_quote ADD COLUMN external_reference TEXT");
}

const quoteDetailColumns = db.prepare("PRAGMA table_info(rfq_quote_detail)").all();
if (!quoteDetailColumns.some(column => column.name === "sell_price")) {
  db.exec("ALTER TABLE rfq_quote_detail ADD COLUMN sell_price INTEGER CHECK (sell_price >= 0)");
}
if (!quoteDetailColumns.some(column => column.name === "quantity")) {
  db.exec("ALTER TABLE rfq_quote_detail ADD COLUMN quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0)");
}

migrateQuoteExportSchema(db);

const seedFile = new URL("../../seed/organization-lists/organizations.json", import.meta.url);
const organizations = JSON.parse(readFileSync(seedFile, "utf8")) as Organization[];
const insertOrganization = db.prepare(`
  INSERT INTO organizations (id, name, type) VALUES (?, ?, ?)
  ON CONFLICT(id) DO NOTHING
`);
for (const { id, name, type } of organizations) {
  insertOrganization.run(id, name, type);
}

const rolesFile = new URL("../../seed/role-lists/roles.json", import.meta.url);
const seedRoles = JSON.parse(readFileSync(rolesFile, "utf8")) as Role[];
interface SeedUser {
  id: string;
  name: string;
  email: string;
  password: string;
  active: boolean;
  organizationId: string | null;
  roles: RoleName[];
  contractCodes?: string[];
}

type GovernmentSeedUser = Omit<SeedUser, "organizationId"> & { organizationName: string };
type TeamSeedUser = Pick<SeedUser, "id" | "name" | "email" | "password" | "active"> & { role: RoleName };

const seedDirectory = new URL("../../seed/", import.meta.url);
seedPriceLists(db, seedDirectory, "larkfield");
seedQuoteExport(db, seedDirectory, "larkfield");

const seedUsers = [
  "superadmin.json",
  "larkfield-rep.json",
  "larkfield-sales-manager.json",
  "larkfield-program-manager.json",
].map(filename => {
  const file = new URL(`user-lists/${filename}`, seedDirectory);
  return JSON.parse(readFileSync(file, "utf8")) as SeedUser;
});
const governmentUsers = JSON.parse(readFileSync(new URL("user-lists/government-users.json", seedDirectory), "utf8")) as GovernmentSeedUser[];
const teamUsers = JSON.parse(readFileSync(new URL("users.json", seedDirectory), "utf8")) as TeamSeedUser[];
const seedPasswords = new Map(
  [...teamUsers, ...seedUsers, ...governmentUsers].map(user => [user.id, user.password]),
);

db.exec("BEGIN IMMEDIATE");
try {
  const insertRole = db.prepare("INSERT INTO roles (id, name) VALUES (?, ?) ON CONFLICT(name) DO NOTHING");
  for (const { id, name } of seedRoles) insertRole.run(id, name);
  const migrateRoleAssignments = db.prepare(`
    INSERT OR IGNORE INTO user_roles (user_id, role_id)
    SELECT assignment.user_id, replacement.id FROM user_roles AS assignment
    JOIN roles AS legacy ON legacy.id = assignment.role_id AND legacy.name = ?
    JOIN roles AS replacement ON replacement.name = ?
  `);
  const deleteLegacyAssignments = db.prepare("DELETE FROM user_roles WHERE role_id IN (SELECT id FROM roles WHERE name = ?)");
  const deleteLegacyRole = db.prepare("DELETE FROM roles WHERE name = ?");
  for (const [oldRole, newRole] of [["operator", "sales-manager"], ["manager", "sales-rep"], ["rep", "sales-rep"]]) {
    migrateRoleAssignments.run(oldRole, newRole);
    deleteLegacyAssignments.run(oldRole);
    deleteLegacyRole.run(oldRole);
  }

  const seedApplied = db.prepare("SELECT 1 FROM applied_seeds WHERE id = ?");
  const existingUser = db.prepare("SELECT id FROM users WHERE id = ?");
  const markApplied = db.prepare("INSERT INTO applied_seeds (id) VALUES (?) ON CONFLICT(id) DO NOTHING");
  const assignRole = db.prepare(`
    INSERT INTO user_roles (user_id, role_id) SELECT ?, id FROM roles WHERE name = ?
    ON CONFLICT(user_id, role_id) DO NOTHING
  `);
  const assignContract = db.prepare("INSERT INTO rfq_user_contract (user_id, contract_id) SELECT ?, id FROM rfq_contract WHERE code = ?");
  const findBuyerOrganization = db.prepare("SELECT id FROM organizations WHERE name = ? COLLATE NOCASE AND type = 'buyer' ORDER BY id LIMIT 1");
  function seedUser(user: SeedUser | GovernmentSeedUser, updateExisting = false) {
    const seedId = updateExisting ? `team-users-v1:${user.id}` : user.id;
    const accountExists = existingUser.get(user.id);
    if (accountExists && seedApplied.get(seedId)) return;
    markApplied.run(seedId);
    if (!updateExisting && accountExists) return;
    const organizationId = "organizationName" in user
      ? findBuyerOrganization.get(user.organizationName)?.id
      : user.organizationId;
    if (organizationId === undefined) throw new Error(`Buyer organization missing for seed user ${user.id}.`);
    const salt = randomBytes(16).toString("hex");
    const key = scryptSync(seedPasswords.get(user.id) ?? user.password, salt, 64).toString("hex");
    db.prepare(`
      INSERT INTO users (id, name, email, password_hash, active, organization_id)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        password_hash = excluded.password_hash,
        active = excluded.active,
        organization_id = excluded.organization_id
    `).run(
      user.id, user.name, user.email,
      `scrypt:${salt}:${key}`, Number(user.active), organizationId,
    );

    for (const role of user.roles) assignRole.run(user.id, role);
    for (const code of user.contractCodes ?? []) {
      if (assignContract.run(user.id, code).changes !== 1) throw new Error(`Unknown seed contract: ${code}`);
    }
  }
  for (const user of seedUsers) seedUser(user);
  for (const user of teamUsers) {
    seedUser({ ...user, organizationId: "larkfield", roles: [user.role] }, true);
  }
  const programAssignmentSeed = "program-manager-contracts-v1";
  if (!seedApplied.get(programAssignmentSeed)) {
    const contracts = JSON.parse(readFileSync(new URL("contracts.json", seedDirectory), "utf8")) as {
      code: string;
      program_manager: string;
    }[];
    const assignProgramManager = db.prepare(`
      INSERT INTO rfq_user_contract (user_id, contract_id)
      SELECT ?, id FROM rfq_contract WHERE code = ?
      ON CONFLICT(user_id, contract_id) DO NOTHING
    `);
    for (const contract of contracts) assignProgramManager.run(contract.program_manager, contract.code);
    markApplied.run(programAssignmentSeed);
  }
  const assignBuyer = db.prepare(`
    UPDATE rfq_quote SET gov_user_id = ?
    WHERE gov_user_id IS NULL AND gov_org_id = (
      SELECT organization.id FROM organizations AS organization
      JOIN users ON users.organization_id = organization.id
      JOIN user_roles ON user_roles.user_id = users.id
      JOIN roles ON roles.id = user_roles.role_id AND roles.name = 'government'
      WHERE users.id = ? AND users.active = 1 AND organization.type = 'buyer' AND organization.name = ? COLLATE NOCASE
    )
  `);
  const renameDemoBuyer = db.prepare("UPDATE users SET name = ? WHERE id = ? AND name = ?");
  const renumberDemoBuyer = db.prepare(`
    UPDATE users SET email = ? WHERE id = ? AND email = ?
      AND NOT EXISTS (SELECT 1 FROM users AS other WHERE other.email = ? AND other.id <> users.id)
  `);
  for (const buyer of governmentUsers) {
    seedUser(buyer);
    renameDemoBuyer.run(buyer.name, buyer.id, `buyer-${buyer.organizationName}`);
    renumberDemoBuyer.run(buyer.email, buyer.id, `${buyer.id.slice(2)}@larkfield.example`, buyer.email);
    assignBuyer.run(buyer.id, buyer.id, buyer.organizationName);
  }
  const findSeedPassword = db.prepare("SELECT password_hash FROM users WHERE id = ?");
  const updateSeedPassword = db.prepare("UPDATE users SET password_hash = ? WHERE id = ?");
  for (const [userId, password] of seedPasswords) {
    const account = findSeedPassword.get(userId) as { password_hash: string } | undefined;
    if (!account) continue;
    const [scheme, previousSalt, previousKey] = account.password_hash.split(":");
    if (scheme === "scrypt" && previousSalt && scryptSync(password, previousSalt, 64).toString("hex") === previousKey) continue;
    const salt = randomBytes(16).toString("hex");
    const key = scryptSync(password, salt, 64).toString("hex");
    const passwordHash = `scrypt:${salt}:${key}`;
    updateSeedPassword.run(passwordHash, userId);
  }
  db.exec(`
    UPDATE rfq_quote SET seller_rep_id = created_by
    WHERE seller_rep_id IS NULL AND imported_from_export = 0 AND external_reference IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM users
        JOIN user_roles ON user_roles.user_id = users.id
        JOIN roles ON roles.id = user_roles.role_id AND roles.name = 'sales-rep'
        WHERE users.id = rfq_quote.created_by AND users.organization_id = rfq_quote.seller_org_id
      )
  `);
  db.exec("COMMIT");
} catch (error) {
  db.exec("ROLLBACK");
  throw error;
}

const organizationDao = new SqliteOrganizationDao(db);
const organizationService = new DefaultOrganizationService(organizationDao);
const auth = new DefaultAuthService(new SqliteAuthDao(db), randomBytes(32));
const login = createAuthApi(auth);
const listOrganizations = requireRoles(auth, ["superadmin"], createOrganizationApi(organizationService));
const userService = new DefaultUserService(new SqliteUserDao(db));
const users = requireRoles(auth, ["superadmin"], createUserApi(userService));
const roles = requireRoles(auth, ["superadmin"], createRoleApi(new DefaultRoleService(new SqliteRoleDao(db))));
const products = requireRoles(auth, ["superadmin"], createProductApi(db));
const priceManagementService = new DefaultPriceManagementService(new SqlitePriceManagementDao(db));
const priceManagement = requireRoles(auth, ["sales-manager", "program-manager"], createPriceManagementApi(priceManagementService));
const contracts = requireRoles(auth, ["superadmin", "government", "sales-manager"], createContractApi(priceManagementService));
const rfqService = new DefaultRfqService(new SqliteRfqDao(db));
const governmentRfqs = requireRoles(auth, ["government"], createRfqApi(rfqService));
const sellerRfqs = requireRoles(auth, ["sales-rep"], createSellerRfqApi(rfqService));
const programManager = requireRoles(auth, ["program-manager"], createProgramManagerApi(rfqService));
const salesManager = requireRoles(auth, ["sales-manager"], createSalesManagerApi(rfqService));

const server = createServer((request, response) => {
  const path = request.url?.split("?", 1)[0];

  switch (path) {
    case loginPath:
      return login(request, response);
    case organizationListPath:
      return listOrganizations(request, response);
    case userListPath:
    case userCreatePath:
    case userUpdatePath:
    case userDeletePath:
      return users(request, response);
    case roleListPath:
      return roles(request, response);
    case contractListPath:
      return contracts(request, response);
    case governmentRfqListPath:
    case governmentRfqCreatePath:
    case governmentRfqDecisionPath:
    case governmentRfqProductsPath:
    case governmentRfqSellersPath:
      return governmentRfqs(request, response);
    case sellerRfqListPath:
    case sellerRfqContractsPath:
    case sellerRfqSubmitPath:
    case sellerRfqSavePath:
    case sellerRfqHistoryPath:
      return sellerRfqs(request, response);
    case programQuoteListPath:
    case programContractsPath:
    case programRepsPath:
    case programAssignPath:
      return programManager(request, response);
    case salesManagerListPath:
    case salesManagerActivityPath:
      return salesManager(request, response);
    case productListPath:
    case productCreatePath:
    case productUpdatePath:
      return products(request, response);
    case priceListPath:
    case priceOptionsPath:
    case priceCreatePath:
    case priceUpdatePath:
    case priceDeletePath:
      return priceManagement(request, response);
    default:
      sendJson(response, 404, { error: "Route not found." });
  }
});

const port = Number(process.env.PORT ?? 3000);

server.listen(port, "127.0.0.1", () => {
  const address = server.address();
  if (address && typeof address === "object") {
    console.log(`Backend listening at http://127.0.0.1:${address.port}`);
  }
});

server.once("close", () => db.close());
process.once("SIGINT", () => server.close());
process.once("SIGTERM", () => server.close());
