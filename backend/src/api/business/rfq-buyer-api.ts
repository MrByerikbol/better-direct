import type { IncomingMessage, ServerResponse } from "node:http";
import { quoteStatuses } from "../../domain/business/rfq-quote.ts";
import { PaginationError } from "../../domain/pagination.ts";
import type { RfqService } from "../../service/business/rfq-service.ts";
import { RfqInputError } from "../../service/business/rfq-service.ts";
import type { AuthAccess } from "../../service/core/auth-service.ts";
import { sendJson } from "../http-response.ts";
import { JsonBodyError, readJsonBody } from "../json-body.ts";
import { parseListQuery } from "../list-query.ts";

export const governmentRfqListPath = "/api/business/rfq/list";
export const governmentRfqSellersPath = "/api/business/rfq/sellers";
export const governmentRfqProductsPath = "/api/business/rfq/products";
export const governmentRfqCreatePath = "/api/business/rfq/create";
export const governmentRfqDecisionPath = "/api/business/rfq/decision";

export function createRfqApi(service: RfqService) {
  return async (request: IncomingMessage, response: ServerResponse, access: AuthAccess): Promise<void> => {
    if (access.organization?.type !== "buyer") {
      sendJson(response, 403, { error: "A government buyer organization is required." });
      return;
    }
    const { pathname, searchParams } = new URL(request.url ?? "/", "http://localhost");
    const method = pathname === governmentRfqCreatePath || pathname === governmentRfqDecisionPath ? "POST" : "GET";
    if (request.method !== method) {
      response.setHeader("Allow", method);
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }
    try {
      if (pathname === governmentRfqSellersPath) {
        sendJson(response, 200, { items: service.listSellers() });
        return;
      }
      if (pathname === governmentRfqProductsPath) {
        const seller = searchParams.get("sellerOrgId")?.trim() ?? "";
        const contract = searchParams.get("contractId")?.trim() ?? "";
        sendJson(response, 200, { items: service.listProducts(seller, contract) });
        return;
      }
      if (pathname === governmentRfqCreatePath) {
        const body = await readJsonBody(request);
        const id = service.create({ userId: access.userId, orgId: access.organization.id }, body);
        sendJson(response, 201, { id });
        return;
      }
      if (pathname === governmentRfqDecisionPath) {
        const result = service.decideQuote({ userId: access.userId, orgId: access.organization.id }, await readJsonBody(request));
        sendJson(response, 200, result);
        return;
      }
      const statusParam = searchParams.get("status")?.trim().toLowerCase();
      const status = quoteStatuses.find(value => value.toLowerCase() === statusParam);
      if (statusParam && !status) {
        sendJson(response, 400, { error: `Status must be one of ${quoteStatuses.join(", ")}.` });
        return;
      }

      const result = service.listForGovernmentOrganization(access.organization.id, {
        ...parseListQuery(searchParams),
        contractId: searchParams.get("contractId")?.trim() || undefined,
        status,
      });
      sendJson(response, 200, {
        ...result,
        items: result.items.map(quote => ({
          ...quote, canDecide: quote.status === "Submitted" && quote.governmentUser?.id === access.userId,
        })),
      });
    } catch (error) {
      if (error instanceof JsonBodyError || error instanceof RfqInputError) {
        sendJson(response, error.status, { error: error.message });
        return;
      }
      if (error instanceof PaginationError) {
        sendJson(response, 400, { error: error.message });
        return;
      }
      sendJson(response, 500, { error: "Could not process the RFQ request." });
    }
  };
}
