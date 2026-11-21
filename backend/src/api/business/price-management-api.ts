import type { IncomingMessage, ServerResponse } from "node:http";
import { PaginationError } from "../../domain/pagination.ts";
import type { AuthAccess } from "../../service/core/auth-service.ts";
import { PriceManagementError } from "../../service/business/price-management-service.ts";
import type { PriceManagementService } from "../../service/business/price-management-service.ts";
import { sendJson } from "../http-response.ts";
import { JsonBodyError, readJsonBody } from "../json-body.ts";
import { parseListQuery } from "../list-query.ts";

export const priceListPath = "/api/business/price-management/list";
export const priceOptionsPath = "/api/business/price-management/options";
export const priceCreatePath = "/api/business/price-management/create";
export const priceUpdatePath = "/api/business/price-management/update";
export const priceDeletePath = "/api/business/price-management/delete";

const methods = new Map([
  [priceListPath, "GET"],
  [priceOptionsPath, "GET"],
  [priceCreatePath, "POST"],
  [priceUpdatePath, "PUT"],
  [priceDeletePath, "DELETE"],
]);

export function createPriceManagementApi(service: PriceManagementService) {
  return async (request: IncomingMessage, response: ServerResponse, access: AuthAccess): Promise<void> => {
    if (access.organization?.type !== "seller") {
      sendJson(response, 403, { error: "A seller organization is required." });
      return;
    }
    const scope = {
      orgId: access.organization.id,
      managerId: access.roles.includes("program-manager") ? access.userId : undefined,
    };
    const url = new URL(request.url ?? "/", "http://localhost");
    const method = methods.get(url.pathname);
    if (!method) {
      sendJson(response, 404, { error: "Route not found." });
      return;
    }
    if (method !== request.method) {
      response.setHeader("Allow", method);
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }

    try {
      switch (url.pathname) {
        case priceOptionsPath:
          sendJson(response, 200, service.options(scope));
          return;
        case priceListPath:
          sendJson(response, 200, service.list(scope, {
            ...parseListQuery(url.searchParams),
            contractId: url.searchParams.get("contractId")?.trim() || undefined,
          }));
          return;
        case priceCreatePath:
          sendJson(response, 201, service.create(scope, await readJsonBody(request)));
          return;
        case priceUpdatePath:
          sendJson(response, 200, service.update(scope, await readJsonBody(request)));
          return;
        case priceDeletePath:
          service.delete(scope, {
            contractId: url.searchParams.get("contractId"),
            productId: url.searchParams.get("productId"),
          });
          response.writeHead(204).end();
          return;
      }
    } catch (error) {
      if (error instanceof PriceManagementError || error instanceof JsonBodyError) {
        sendJson(response, error.status, { error: error.message });
      } else if (error instanceof PaginationError) {
        sendJson(response, 400, { error: error.message });
      } else {
        sendJson(response, 500, { error: "Could not process the price entry." });
      }
    }
  };
}
