import { createHmac, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { AuthDao, AuthOrganization } from "../../dao/core/auth-dao.ts";
import type { RoleName } from "../../domain/core/role.ts";

const deriveKey = promisify(scrypt);
const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
const expiresIn = 3600;

interface AccessToken {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: { name: string; organizationName: string | null; organizationType: AuthOrganization["type"] | null; roles: RoleName[] };
}

export interface AuthService {
  login(email: string, password: string): Promise<AccessToken | undefined>;
  accessForToken(token: string): AuthAccess | undefined;
}

export interface AuthAccess {
  userId: string;
  roles: RoleName[];
  organization: AuthOrganization | undefined;
}

export class DefaultAuthService implements AuthService {
  private readonly dao: AuthDao;
  private readonly secret: Buffer;

  constructor(dao: AuthDao, secret: Buffer) {
    this.dao = dao;
    this.secret = secret;
  }

  async login(email: string, password: string): Promise<AccessToken | undefined> {
    const account = this.dao.findActiveByEmail(email);
    const [, salt, storedKey] = account?.passwordHash.match(/^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/) ?? [];
    const key = await deriveKey(password, salt ?? "0".repeat(32), 64) as Buffer;
    if (!account || !storedKey || !timingSafeEqual(key, Buffer.from(storedKey, "hex"))) {
      return undefined;
    }

    const exp = Math.floor(Date.now() / 1000) + expiresIn;
    const payload = Buffer.from(JSON.stringify({ sub: account.id, exp })).toString("base64url");
    const input = `${header}.${payload}`;
    return {
      accessToken: `${input}.${this.sign(input).toString("base64url")}`,
      tokenType: "Bearer",
      expiresIn,
      user: {
        name: account.name,
        organizationName: account.organizationName,
        organizationType: account.organizationType,
        roles: this.dao.listActiveRoles(account.id),
      },
    };
  }

  accessForToken(token: string): AuthAccess | undefined {
    const [tokenHeader, payload, signature, extra] = token.split(".");
    if (tokenHeader !== header || !payload || !signature || extra !== undefined) return undefined;

    const supplied = Buffer.from(signature, "base64url");
    const expected = this.sign(`${tokenHeader}.${payload}`);
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return undefined;
    if (supplied.toString("base64url") !== signature) return undefined;

    const { sub, exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof sub !== "string" || !Number.isSafeInteger(exp) || exp <= Math.floor(Date.now() / 1000)) {
      return undefined;
    }
    return { userId: sub, roles: this.dao.listActiveRoles(sub), organization: this.dao.findActiveOrganization(sub) };
  }

  private sign(input: string): Buffer {
    return createHmac("sha256", this.secret).update(input).digest();
  }
}
