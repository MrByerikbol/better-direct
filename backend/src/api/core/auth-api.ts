import type { IncomingMessage, ServerResponse } from "node:http";
import type { AuthService } from "../../service/core/auth-service.ts";
import { sendJson } from "../http-response.ts";

export const loginPath = "/api/core/auth/login";

export function createAuthApi(auth: AuthService) {
  return async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    if (request.method !== "POST") {
      response.setHeader("Allow", "POST");
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }

    response.setHeader("Cache-Control", "no-store");
    const chunks: Buffer[] = [];
    let size = 0;
    let credentials: { email?: unknown; password?: unknown } | null;
    try {
      for await (const chunk of request.iterator({ destroyOnReturn: false })) {
        size += chunk.length;
        if (size > 8192) {
          request.resume();
          sendJson(response, 413, { error: "Request body is too large." });
          return;
        }
        chunks.push(chunk);
      }
      credentials = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      sendJson(response, 400, { error: "Expected a JSON request body." });
      return;
    }

    if (typeof credentials?.email !== "string" || !credentials.email.trim() ||
        typeof credentials.password !== "string" || !credentials.password) {
      sendJson(response, 400, { error: "Email and password are required." });
      return;
    }

    try {
      const token = await auth.login(credentials.email.trim(), credentials.password);
      sendJson(response, token ? 200 : 401, token ?? { error: "Invalid email or password." });
    } catch {
      sendJson(response, 500, { error: "Could not sign in." });
    }
  };
}
