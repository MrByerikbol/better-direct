import { randomUUID } from "node:crypto";
import type { RequestListener } from "node:http";
import type { DatabaseSync } from "node:sqlite";
import { PaginationError, resolvePagination } from "../../domain/pagination.ts";
import { sendJson } from "../http-response.ts";
import { JsonBodyError, readJsonBody } from "../json-body.ts";
import { parseListQuery } from "../list-query.ts";

export const productListPath = "/api/business/product/list";
export const productCreatePath = "/api/business/product/create";
export const productUpdatePath = "/api/business/product/update";

function field(value: unknown, label: string, limit: number): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > limit) {
    throw new JsonBodyError(400, `${label} must be between 1 and ${limit} characters.`);
  }
  return value.trim();
}

export function createProductApi(db: DatabaseSync): RequestListener {
  const matchingProducts = `
    FROM rfq_product AS product
    WHERE ($contractId IS NULL OR EXISTS (
      SELECT 1 FROM rfq_price_management AS price
      WHERE price.product_id = product.id AND price.contract_id = $contractId
    ))
    AND (instr(lower(product.sku), $search) > 0 OR instr(lower(product.description), $search) > 0)
  `;
  const count = db.prepare(`SELECT COUNT(*) AS total ${matchingProducts}`);
  const list = db.prepare(`
    SELECT product.id, product.sku, product.description, product.manufacturer, product.category
    ${matchingProducts} ORDER BY product.sku COLLATE NOCASE LIMIT $limit OFFSET $offset
  `);
  const insert = db.prepare("INSERT INTO rfq_product (id, sku, description, manufacturer, category) VALUES (?, ?, ?, ?, ?)");
  const update = db.prepare("UPDATE rfq_product SET sku = ?, description = ?, manufacturer = ?, category = ? WHERE id = ?");

  return async (request, response) => {
    const { pathname, searchParams } = new URL(request.url ?? "/", "http://localhost");
    const method = pathname === productListPath ? "GET" : pathname === productCreatePath ? "POST" : "PUT";
    if (request.method !== method) {
      response.setHeader("Allow", method);
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }
    try {
      if (method === "GET") {
        const query = parseListQuery(searchParams);
        const { page, pageSize, offset } = resolvePagination(query);
        const params = {
          $contractId: searchParams.get("contractId")?.trim() || null,
          $search: query.search?.trim().toLowerCase() ?? "",
        };
        const total = count.get(params)?.total;
        const items = list.all({ ...params, $limit: pageSize, $offset: offset });
        sendJson(response, 200, { items, total, page, pageSize });
        return;
      }

      const body = (await readJsonBody(request) ?? {}) as Record<string, unknown>;
      const sku = field(body.sku, "SKU", 100).toUpperCase();
      const description = field(body.description, "Description", 500);
      const manufacturer = field(body.manufacturer, "Manufacturer", 150);
      const category = field(body.category, "Category", 150);
      const id = method === "POST" ? randomUUID() : field(body.id, "Product ID", 100);
      if (method === "POST") {
        insert.run(id, sku, description, manufacturer, category);
      } else if (update.run(sku, description, manufacturer, category, id).changes === 0) {
        sendJson(response, 404, { error: "Product not found." });
        return;
      }
      sendJson(response, method === "POST" ? 201 : 200, { id, sku, description, manufacturer, category });
    } catch (error) {
      if (error instanceof JsonBodyError || error instanceof PaginationError) {
        sendJson(response, error instanceof JsonBodyError ? error.status : 400, { error: error.message });
      } else if (error instanceof Error && "errcode" in error && error.errcode === 2067) {
        sendJson(response, 409, { error: "A product with this SKU already exists." });
      } else {
        sendJson(response, 500, { error: "Could not complete the product request." });
      }
    }
  };
}
