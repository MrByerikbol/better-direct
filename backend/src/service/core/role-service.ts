import type { RoleDao } from "../../dao/core/role-dao.ts";
import type { Role } from "../../domain/core/role.ts";

export interface RoleService {
  list(): Role[];
}

export class DefaultRoleService implements RoleService {
  private readonly roleDao: RoleDao;

  constructor(roleDao: RoleDao) {
    this.roleDao = roleDao;
  }

  list(): Role[] {
    return this.roleDao.list();
  }
}
