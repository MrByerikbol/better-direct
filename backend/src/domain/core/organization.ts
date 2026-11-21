export type OrganizationType = "buyer" | "seller";

export interface Organization {
  readonly id: string;
  readonly name: string;
  readonly type: OrganizationType;
}
