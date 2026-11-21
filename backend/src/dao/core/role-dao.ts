import type { DatabaseSync } from "node:sqlite";
import type { Role } from "../../domain/core/role.ts";

export interface RoleDao {
  list(): Role[];
}

export class SqliteRoleDao implements RoleDao {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  list(): Role[] {
    return this.db.prepare("SELECT id, name FROM roles ORDER BY name").all()
      .map(row => ({ id: row.id as string, name: row.name as Role["name"] }));
  }
}
