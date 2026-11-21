import type { IncomingMessage, ServerResponse } from "node:http";
import { quoteStatuses } from "../../domain/business/rfq-quote.ts";
import { PaginationError } from "../../domain/pagination.ts";
import { RfqInputError } from "../../service/business/rfq-service.ts";
import type { RfqService } from "../../service/business/rfq-service.ts";
import type { AuthAccess } from "../../service/core/auth-service.ts";
import { sendJson } from "../http-response.ts";
import { JsonBodyError, readJsonBody } from "../json-body.ts";
import { parseListQuery } from "../list-query.ts";

export const programQuoteListPath = "/api/business/program-manager/quotes";
export const programContractsPath = "/api/business/program-manager/contracts";
export const programRepsPath = "/api/business/program-manager/reps";
export const programAssignPath = "/api/business/program-manager/assign";

export function createProgramManagerApi(service: RfqService) {
  return async (request: IncomingMessage, response: ServerResponse, access: AuthAccess): Promise<void> => {
    if (access.organization?.type !== "seller") {
      sendJson(response, 403, { error: "A seller organization is required." });
      return;
    }
    const { pathname, searchParams } = new URL(request.url ?? "/", "http://localhost");
    const method = pathname === programAssignPath ? "POST" : "GET";
    if (request.method !== method) {
      response.setHeader("Allow", method);
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }
    const scope = { orgId: access.organization.id, managerId: access.userId };
    try {
      switch (pathname) {
        case programAssignPath:
          sendJson(response, 200, { id: service.assignSalesRep(scope, await readJsonBody(request)) });
          return;
        case programContractsPath:
          sendJson(response, 200, {
            items: service.listSellerContracts(scope.orgId),
            assignedContractIds: service.listManagerContracts(scope.managerId).map(contract => contract.id),
          });
          return;
        case programRepsPath:
          sendJson(response, 200, { items: service.listSellerReps(scope.orgId) });
          return;
      }
      const statusParam = searchParams.get("status")?.trim().toLowerCase();
      const status = quoteStatuses.find(value => value.toLowerCase() === statusParam);
      if (statusParam && !status) throw new RfqInputError(`Status must be one of ${quoteStatuses.join(", ")}.`);
      const assignment = searchParams.get("assignment")?.trim() || undefined;
      if (assignment !== undefined && assignment !== "assigned" && assignment !== "unassigned") {
        throw new RfqInputError("Assignment must be assigned or unassigned.");
      }
      sendJson(response, 200, service.listForSellerManager(scope, {
        ...parseListQuery(searchParams), contractId: searchParams.get("contractId")?.trim() || undefined, status, assignment,
      }));
    } catch (error) {
      if (error instanceof RfqInputError || error instanceof JsonBodyError) sendJson(response, error.status, { error: error.message });
      else if (error instanceof PaginationError) sendJson(response, 400, { error: error.message });
      else sendJson(response, 500, { error: "Could not process the program manager request." });
    }
  };
}
