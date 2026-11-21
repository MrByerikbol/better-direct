export const roleNames = ["superadmin", "government", "sales-rep", "sales-manager", "program-manager"] as const;
export type RoleName = (typeof roleNames)[number];

export interface Role {
  readonly id: string;
  readonly name: RoleName;
}
