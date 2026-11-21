import type { IncomingMessage, RequestListener, ServerResponse } from "node:http";
import type { RoleName } from "../../domain/core/role.ts";
import type { AuthAccess, AuthService } from "../../service/core/auth-service.ts";
import { sendJson } from "../http-response.ts";

export function requireRoles(
  auth: AuthService,
  allowed: readonly RoleName[],
  next: (request: IncomingMessage, response: ServerResponse, access: AuthAccess) => void | Promise<void>,
): RequestListener {
  return (request, response) => {
    const token = request.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    let access: AuthAccess | undefined;
    try {
      access = token ? auth.accessForToken(token) : undefined;
    } catch {
      sendJson(response, 500, { error: "Could not authorize request." });
      return;
    }

    if (!access) {
      response.setHeader("WWW-Authenticate", "Bearer");
      sendJson(response, 401, { error: "A valid bearer token is required." });
      return;
    }
    if (!allowed.some(role => access.roles.includes(role))) {
      sendJson(response, 403, { error: "You do not have access to this resource." });
      return;
    }
    return next(request, response, access);
  };
}
