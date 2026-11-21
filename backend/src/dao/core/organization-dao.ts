import type { DatabaseSync } from "node:sqlite";
import type { Organization, OrganizationType } from "../../domain/core/organization.ts";
import { resolvePagination } from "../../domain/pagination.ts";
import type { Page, PaginationOptions } from "../../domain/pagination.ts";

export interface ListOrganizationsOptions extends PaginationOptions {
  readonly search?: string;
  readonly type?: OrganizationType;
}

export type OrganizationPage = Page<Organization>;

export interface OrganizationDao {
  list(options?: ListOrganizationsOptions): OrganizationPage;
}

export class SqliteOrganizationDao implements OrganizationDao {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  list(options: ListOrganizationsOptions = {}): OrganizationPage {
    const { page, pageSize, offset } = resolvePagination(options);

    const search = options.search?.trim() ?? "";
    const type = options.type ?? null;
    const filter = `
      FROM organizations
      WHERE ($type IS NULL OR type = $type)
        AND instr(lower(name), lower($search)) > 0
    `;
    const filters = { $type: type, $search: search };

    const { total } = this.db.prepare(`SELECT COUNT(*) AS total ${filter}`)
      .get(filters) as { total: number };
    const rows = this.db.prepare(`
      SELECT id, name, type
      ${filter}
      ORDER BY name COLLATE NOCASE, id
      LIMIT $limit OFFSET $offset
    `).all({ ...filters, $limit: pageSize, $offset: offset });
    const items = rows.map(({ id, name, type }): Organization => ({
      id: id as string,
      name: name as string,
      type: type as OrganizationType,
    }));

    return { items, page, pageSize, total };
  }
}
