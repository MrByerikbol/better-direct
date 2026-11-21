import type { IncomingMessage, ServerResponse } from "node:http";
import { PaginationError, resolvePagination } from "../../domain/pagination.ts";
import type { OrganizationService } from "../../service/core/organization-service.ts";
import { sendJson } from "../http-response.ts";
import { parseListQuery } from "../list-query.ts";

export const organizationListPath = "/api/core/organization/list";

export function createOrganizationApi(service: OrganizationService) {
  return (request: IncomingMessage, response: ServerResponse): void => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname !== organizationListPath) {
      sendJson(response, 404, { error: "Route not found." });
      return;
    }
    if (request.method !== "GET") {
      response.setHeader("Allow", "GET");
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }

    const query = parseListQuery(url.searchParams);
    const type = url.searchParams.get("type");

    try {
      resolvePagination(query);
      if (type !== null && type !== "buyer" && type !== "seller") {
        sendJson(response, 400, { error: "Type must be buyer or seller." });
        return;
      }
      const result = service.list({ ...query, type: type ?? undefined });
      sendJson(response, 200, result);
    } catch (error) {
      if (error instanceof PaginationError) {
        sendJson(response, 400, { error: error.message });
        return;
      }
      sendJson(response, 500, { error: "Could not list organizations." });
    }
  };
}
