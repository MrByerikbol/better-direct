import type { IncomingMessage, ServerResponse } from "node:http";
import { quoteStatuses } from "../../domain/business/rfq-quote.ts";
import { PaginationError } from "../../domain/pagination.ts";
import type { RfqService } from "../../service/business/rfq-service.ts";
import { RfqInputError } from "../../service/business/rfq-service.ts";
import type { AuthAccess } from "../../service/core/auth-service.ts";
import { sendJson } from "../http-response.ts";
import { JsonBodyError, readJsonBody } from "../json-body.ts";
import { parseListQuery } from "../list-query.ts";

export const sellerRfqListPath = "/api/business/rfq/seller/list";
export const sellerRfqContractsPath = "/api/business/rfq/seller/contracts";
export const sellerRfqSubmitPath = "/api/business/rfq/seller/submit";
export const sellerRfqSavePath = "/api/business/rfq/seller/save-draft";
export const sellerRfqHistoryPath = "/api/business/rfq/seller/history";

export function createSellerRfqApi(service: RfqService) {
  return async (request: IncomingMessage, response: ServerResponse, access: AuthAccess): Promise<void> => {
    if (access.organization?.type !== "seller") {
      sendJson(response, 403, { error: "A seller organization is required." });
      return;
    }
    const { pathname, searchParams } = new URL(request.url ?? "/", "http://localhost");
    const writing = pathname === sellerRfqSubmitPath || pathname === sellerRfqSavePath;
    const method = writing ? "POST" : "GET";
    if (request.method !== method) {
      response.setHeader("Allow", method);
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }

    try {
      const scope = { orgId: access.organization.id, managerId: access.userId };
      if (pathname === sellerRfqHistoryPath) {
        sendJson(response, 200, { items: service.listRevisions(scope, searchParams.get("quoteId") ?? "") });
        return;
      }
      if (writing) {
        const submit = pathname === sellerRfqSubmitPath;
        const id = service.writeQuote(scope, await readJsonBody(request, 32_768), submit);
        sendJson(response, 200, { id, status: submit ? "Submitted" : "Draft" });
        return;
      }
      if (pathname === sellerRfqContractsPath) {
        sendJson(response, 200, { items: service.listSellerContracts(access.organization.id) });
        return;
      }
      const statusParam = searchParams.get("status")?.trim().toLowerCase();
      const status = quoteStatuses.find(value => value.toLowerCase() === statusParam);
      if (statusParam && !status) {
        sendJson(response, 400, { error: `Status must be one of ${quoteStatuses.join(", ")}.` });
        return;
      }
      sendJson(response, 200, service.listForSalesRep(scope, {
        ...parseListQuery(searchParams),
        contractId: searchParams.get("contractId")?.trim() || undefined,
        status,
      }));
    } catch (error) {
      if (error instanceof JsonBodyError || error instanceof RfqInputError) {
        sendJson(response, error.status, { error: error.message });
        return;
      }
      if (error instanceof PaginationError) {
        sendJson(response, 400, { error: error.message });
        return;
      }
      sendJson(response, 500, { error: "Could not process the seller quote request." });
    }
  };
}
