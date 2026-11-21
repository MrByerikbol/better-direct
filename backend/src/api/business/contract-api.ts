import type { RequestListener } from "node:http";
import type { PriceManagementService } from "../../service/business/price-management-service.ts";
import { sendJson } from "../http-response.ts";

export const contractListPath = "/api/business/contract/list";

export function createContractApi(service: Pick<PriceManagementService, "contracts">): RequestListener {
  return (request, response) => {
    if (request.method !== "GET") {
      response.setHeader("Allow", "GET");
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }
    try {
      sendJson(response, 200, { items: service.contracts() });
    } catch {
      sendJson(response, 500, { error: "Could not list contracts." });
    }
  };
}
