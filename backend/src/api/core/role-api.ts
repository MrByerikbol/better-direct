import type { RequestListener } from "node:http";
import type { RoleService } from "../../service/core/role-service.ts";
import { sendJson } from "../http-response.ts";

export const roleListPath = "/api/core/role/list";

export function createRoleApi(service: RoleService): RequestListener {
  return (request, response) => {
    if (request.method !== "GET") {
      response.setHeader("Allow", "GET");
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }
    try {
      sendJson(response, 200, { items: service.list() });
    } catch {
      sendJson(response, 500, { error: "Could not list roles." });
    }
  };
}
