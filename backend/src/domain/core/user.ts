import type { Organization } from "./organization.ts";
import type { Role } from "./role.ts";

export interface User {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly active: boolean;
  // Platform users such as superadmins have no organization.
  readonly organization: Organization | null;
  readonly roles: readonly Role[];
}
