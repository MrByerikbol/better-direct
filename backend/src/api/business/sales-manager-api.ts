import type { IncomingMessage, ServerResponse } from "node:http";
import { quoteStatuses } from "../../domain/business/rfq-quote.ts";
import { PaginationError } from "../../domain/pagination.ts";
import { RfqInputError } from "../../service/business/rfq-service.ts";
import type { RfqService } from "../../service/business/rfq-service.ts";
import type { AuthAccess } from "../../service/core/auth-service.ts";
import { sendJson } from "../http-response.ts";
import { parseListQuery } from "../list-query.ts";

export const salesManagerListPath = "/api/business/sales-manager/list";
export const salesManagerActivityPath = "/api/business/sales-manager/activity";

export function createSalesManagerApi(service: RfqService) {
  return (request: IncomingMessage, response: ServerResponse, access: AuthAccess): void => {
    if (access.organization?.type !== "seller") {
      sendJson(response, 403, { error: "A seller organization is required." });
      return;
    }
    if (request.method !== "GET") {
      response.setHeader("Allow", "GET");
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }
    const { pathname, searchParams } = new URL(request.url ?? "/", "http://localhost");
    try {
      const orgId = access.organization.id;
      if (pathname === salesManagerActivityPath) {
        sendJson(response, 200, service.listSalesActivity(orgId, searchParams.get("quoteId") ?? ""));
        return;
      }
      const statusParam = searchParams.get("status")?.trim().toLowerCase();
      const status = quoteStatuses.find(value => value.toLowerCase() === statusParam);
      if (statusParam && !status) throw new RfqInputError(`Status must be one of ${quoteStatuses.join(", ")}.`);
      sendJson(response, 200, service.listForSalesManager(orgId, {
        ...parseListQuery(searchParams), contractId: searchParams.get("contractId")?.trim() || undefined, status,
      }));
    } catch (error) {
      if (error instanceof RfqInputError) sendJson(response, error.status, { error: error.message });
      else if (error instanceof PaginationError) sendJson(response, 400, { error: error.message });
      else sendJson(response, 500, { error: "Could not load sales quote information." });
    }
  };
}
