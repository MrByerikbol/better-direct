import type { DatabaseSync } from "node:sqlite";
import type { RoleName } from "../../domain/core/role.ts";
import type { OrganizationType } from "../../domain/core/organization.ts";

export interface AuthOrganization {
  id: string;
  type: OrganizationType;
}

interface LoginAccount {
  id: string;
  name: string;
  organizationName: string | null;
  organizationType: OrganizationType | null;
  passwordHash: string;
}

export interface AuthDao {
  findActiveByEmail(email: string): LoginAccount | undefined;
  listActiveRoles(userId: string): RoleName[];
  findActiveOrganization(userId: string): AuthOrganization | undefined;
}

export class SqliteAuthDao implements AuthDao {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  findActiveByEmail(email: string): LoginAccount | undefined {
    return this.db.prepare(`
      SELECT users.id, users.name, users.password_hash AS passwordHash,
        organizations.name AS organizationName, organizations.type AS organizationType
      FROM users
      LEFT JOIN organizations ON organizations.id = users.organization_id
      WHERE users.email = ? AND users.active = 1
    `).get(email) as LoginAccount | undefined;
  }

  listActiveRoles(userId: string): RoleName[] {
    return this.db.prepare(`
      SELECT roles.name FROM users
      JOIN user_roles ON user_roles.user_id = users.id
      JOIN roles ON roles.id = user_roles.role_id
      WHERE users.id = ? AND users.active = 1
    `).all(userId).map(row => row.name as RoleName);
  }

  findActiveOrganization(userId: string): AuthOrganization | undefined {
    return this.db.prepare(`
      SELECT organizations.id, organizations.type FROM users
      JOIN organizations ON organizations.id = users.organization_id
      WHERE users.id = ? AND users.active = 1
    `).get(userId) as AuthOrganization | undefined;
  }
}
