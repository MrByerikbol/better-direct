import type { DatabaseSync } from "node:sqlite";
import type { RoleName } from "../../domain/core/role.ts";
import type { User } from "../../domain/core/user.ts";
import type { OrganizationType } from "../../domain/core/organization.ts";
import { resolvePagination } from "../../domain/pagination.ts";
import type { Page, PaginationOptions } from "../../domain/pagination.ts";

export interface UserListItem extends Pick<User, "id" | "name" | "email" | "active"> {
  readonly roles: string;
  readonly company: string | null;
  readonly organizationId: string | null;
  readonly contractIds: readonly string[];
}

export interface UserWrite {
  name: string;
  email: string;
  active: boolean;
  organizationId: string | null;
  roles: RoleName[];
  contractIds: string[];
  passwordHash?: string;
}

export interface ListUsersOptions extends PaginationOptions {
  readonly search?: string;
  readonly role?: RoleName;
}

export interface UserDao {
  list(options?: ListUsersOptions): Page<UserListItem>;
  organizationType(id: string): OrganizationType | undefined;
  save(id: string, user: UserWrite, create: boolean): "saved" | "missing" | "duplicate" | "last-admin" | "unknown-contract";
  delete(id: string): "deleted" | "missing" | "last-admin";
}

export class SqliteUserDao implements UserDao {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  list(options: ListUsersOptions = {}): Page<UserListItem> {
    const { page, pageSize, offset } = resolvePagination(options);
    const users = `
      WITH user_list AS (
        SELECT users.id, users.name, users.email, users.active, users.organization_id, organizations.name AS company,
          (SELECT json_group_array(contract_id ORDER BY contract_id)
            FROM rfq_user_contract WHERE user_id = users.id) AS contract_ids,
          COALESCE((
            SELECT group_concat(roles.name, ', ' ORDER BY roles.name)
            FROM user_roles
            JOIN roles ON roles.id = user_roles.role_id
            WHERE user_roles.user_id = users.id
          ), '') AS roles
        FROM users
        LEFT JOIN organizations ON organizations.id = users.organization_id
        WHERE ($role IS NULL OR EXISTS (
          SELECT 1 FROM user_roles
          JOIN roles ON roles.id = user_roles.role_id
          WHERE user_roles.user_id = users.id AND roles.name = $role
        ))
      )
    `;
    const filter = `
      FROM user_list
      WHERE $search = '' OR instr(lower(id), lower($search)) > 0
        OR instr(lower(name), lower($search)) > 0
        OR instr(lower(email), lower($search)) > 0
        OR instr(lower(COALESCE(company, '')), lower($search)) > 0
        OR instr(lower(roles), lower($search)) > 0
        OR lower($search) = CASE active WHEN 1 THEN 'active' ELSE 'inactive' END
    `;
    const filters = { $role: options.role ?? null, $search: options.search?.trim() ?? "" };
    const { total } = this.db.prepare(`${users} SELECT COUNT(*) AS total ${filter}`)
      .get(filters) as { total: number };
    const rows = this.db.prepare(`
      ${users} SELECT id, name, email, active, organization_id, company, roles, contract_ids ${filter}
      ORDER BY name COLLATE NOCASE, id
      LIMIT $limit OFFSET $offset
    `).all({ ...filters, $limit: pageSize, $offset: offset });
    const items = rows.map((row): UserListItem => ({
      id: row.id as string,
      name: row.name as string,
      email: row.email as string,
      active: row.active === 1,
      company: row.company as string | null,
      organizationId: row.organization_id as string | null,
      roles: row.roles as string,
      contractIds: JSON.parse(row.contract_ids as string) as string[],
    }));

    return { items, page, pageSize, total };
  }

  organizationType(id: string): OrganizationType | undefined {
    return this.db.prepare("SELECT type FROM organizations WHERE id = ?").get(id)?.type as OrganizationType | undefined;
  }

  save(id: string, user: UserWrite, create: boolean): ReturnType<UserDao["save"]> {
    return this.transaction(() => {
      const existing = create ? undefined : this.db.prepare("SELECT organization_id FROM users WHERE id = ?").get(id);
      if (!create && !existing) return "missing";
      if (this.db.prepare("SELECT 1 FROM users WHERE email = ? AND id <> ?").get(user.email, id)) return "duplicate";
      if (!create && (!user.active || !user.roles.includes("superadmin")) && this.isLastAdmin(id)) return "last-admin";
      const contractExists = this.db.prepare("SELECT 1 FROM rfq_contract WHERE id = ?");
      if (user.contractIds.some(contractId => !contractExists.get(contractId))) return "unknown-contract";
      const keepLegacyRepAssignments = existing?.organization_id === user.organizationId
        && user.roles.includes("sales-rep") && !user.roles.includes("program-manager")
        && Boolean(this.db.prepare(`
          SELECT 1 FROM user_roles AS assignment
          JOIN roles ON roles.id = assignment.role_id
          WHERE assignment.user_id = ? AND roles.name IN ('sales-rep', 'program-manager')
          GROUP BY assignment.user_id HAVING COUNT(*) = 1 AND MAX(roles.name) = 'sales-rep'
        `).get(id));

      if (create) {
        this.db.prepare(`
          INSERT INTO users (id, name, email, active, organization_id, password_hash) VALUES (?, ?, ?, ?, ?, ?)
        `).run(id, user.name, user.email, Number(user.active), user.organizationId, user.passwordHash!);
      } else {
        this.db.prepare(`
          UPDATE users SET name = ?, email = ?, active = ?, organization_id = ?,
            password_hash = COALESCE(?, password_hash) WHERE id = ?
        `).run(user.name, user.email, Number(user.active), user.organizationId, user.passwordHash ?? null, id);
        this.db.prepare("DELETE FROM user_roles WHERE user_id = ?").run(id);
      }

      const assignRole = this.db.prepare("INSERT INTO user_roles (user_id, role_id) SELECT ?, id FROM roles WHERE name = ?");
      for (const role of user.roles) {
        if (assignRole.run(id, role).changes !== 1) throw new Error("Missing role reference data.");
      }
      if (!create && !keepLegacyRepAssignments) this.db.prepare("DELETE FROM rfq_user_contract WHERE user_id = ?").run(id);
      const assignContract = this.db.prepare("INSERT INTO rfq_user_contract (user_id, contract_id) VALUES (?, ?)");
      for (const contractId of user.contractIds) assignContract.run(id, contractId);
      return "saved";
    });
  }

  delete(id: string): "deleted" | "missing" | "last-admin" {
    return this.transaction(() => {
      if (this.isLastAdmin(id)) return "last-admin";
      this.db.prepare("DELETE FROM user_roles WHERE user_id = ?").run(id);
      return this.db.prepare("DELETE FROM users WHERE id = ?").run(id).changes === 1 ? "deleted" : "missing";
    });
  }

  private isLastAdmin(id: string): boolean {
    const admins = this.db.prepare(`
      SELECT users.id FROM users JOIN user_roles ON user_roles.user_id = users.id
      JOIN roles ON roles.id = user_roles.role_id
      WHERE users.active = 1 AND roles.name = 'superadmin' LIMIT 2
    `).all();
    return admins.length === 1 && admins[0].id === id;
  }

  private transaction<T>(operation: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = operation();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
}
