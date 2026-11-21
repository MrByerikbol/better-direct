import { randomBytes, randomUUID, scrypt } from "node:crypto";
import { promisify } from "node:util";
import type { ListUsersOptions, UserDao, UserListItem, UserWrite } from "../../dao/core/user-dao.ts";
import { roleNames } from "../../domain/core/role.ts";
import type { RoleName } from "../../domain/core/role.ts";
import type { Page } from "../../domain/pagination.ts";

export interface UserService {
  list(options?: ListUsersOptions): Page<UserListItem>;
  save(input: unknown, id?: string): Promise<string>;
  delete(id: string): void;
}

export class UserServiceError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const deriveKey = promisify(scrypt);

export class DefaultUserService implements UserService {
  private readonly userDao: UserDao;

  constructor(userDao: UserDao) {
    this.userDao = userDao;
  }

  list(options?: ListUsersOptions): Page<UserListItem> {
    return this.userDao.list(options);
  }

  async save(input: unknown, id?: string): Promise<string> {
    const user = this.validate(input, id === undefined);
    const { password, ...data } = user;
    const target = id ?? randomUUID();
    if (password) {
      const salt = randomBytes(16).toString("hex");
      const key = await deriveKey(password, salt, 64) as Buffer;
      data.passwordHash = `scrypt:${salt}:${key.toString("hex")}`;
    }

    const result = this.userDao.save(target, data, id === undefined);
    if (result === "missing") throw new UserServiceError(404, "User not found.");
    if (result === "duplicate") throw new UserServiceError(409, "A user with this email already exists.");
    if (result === "last-admin") throw new UserServiceError(409, "Keep at least one active superadmin.");
    if (result === "unknown-contract") throw new UserServiceError(400, "One of the selected contracts does not exist.");
    return target;
  }

  delete(id: string): void {
    const result = this.userDao.delete(id);
    if (result === "missing") throw new UserServiceError(404, "User not found.");
    if (result === "last-admin") throw new UserServiceError(409, "Keep at least one active superadmin.");
  }

  private validate(input: unknown, create: boolean): UserWrite & { password?: string } {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
      throw new UserServiceError(400, "Expected a user object.");
    }
    const { name, email, password, active, organizationId, roles, contractIds = [] } = input as Record<string, unknown>;
    if (typeof name !== "string" || !name.trim() || name.trim().length > 120) {
      throw new UserServiceError(400, "Enter a name of 1–120 characters.");
    }
    if (typeof email !== "string" || email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      throw new UserServiceError(400, "Enter a valid email address.");
    }
    if ((create || password !== undefined) && (typeof password !== "string" || !password.trim() || password.length > 256)) {
      throw new UserServiceError(400, "Enter a password of 1–256 characters.");
    }
    if (typeof active !== "boolean" || (organizationId !== null && typeof organizationId !== "string")) {
      throw new UserServiceError(400, "Provide an active status and a valid organization selection.");
    }
    if (!Array.isArray(roles) || !roles.length || roles.some(role => !roleNames.includes(role))) {
      throw new UserServiceError(400, "Select at least one valid role.");
    }
    const selectedRoles = [...new Set<RoleName>(roles)];
    const organizationType = typeof organizationId === "string" ? this.userDao.organizationType(organizationId) : undefined;
    if (selectedRoles.includes("superadmin")) {
      if (selectedRoles.length !== 1 || organizationId !== null) {
        throw new UserServiceError(400, "Superadmin is a platform role and requires no organization or additional roles.");
      }
    } else if (selectedRoles.some(role => role === "government" ? organizationType !== "buyer" : organizationType !== "seller")) {
      throw new UserServiceError(400, "Government users need a buyer organization. Seller roles need a seller organization.");
    }
    if (!Array.isArray(contractIds) || contractIds.some(id => typeof id !== "string" || !id.trim())) {
      throw new UserServiceError(400, "Select valid contracts.");
    }
    const needsContracts = selectedRoles.includes("program-manager");
    if (needsContracts && contractIds.length === 0) throw new UserServiceError(400, "Program managers need at least one assigned contract.");
    if (!needsContracts && contractIds.length > 0) throw new UserServiceError(400, "Contract assignments require the program manager role.");
    return {
      name: name.trim(), email: email.trim(), password: password as string | undefined,
      active, organizationId, roles: selectedRoles, contractIds: [...new Set<string>(contractIds)],
    };
  }
}
