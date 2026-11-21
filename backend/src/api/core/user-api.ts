import type { IncomingMessage, ServerResponse } from "node:http";
import { roleNames } from "../../domain/core/role.ts";
import { PaginationError } from "../../domain/pagination.ts";
import type { UserService } from "../../service/core/user-service.ts";
import { UserServiceError } from "../../service/core/user-service.ts";
import { sendJson } from "../http-response.ts";
import { JsonBodyError, readJsonBody } from "../json-body.ts";
import { parseListQuery } from "../list-query.ts";

export const userListPath = "/api/core/user/list";
export const userCreatePath = "/api/core/user/create";
export const userUpdatePath = "/api/core/user/update";
export const userDeletePath = "/api/core/user/delete";

const mutationMethods: Readonly<Record<string, string>> = {
  [userCreatePath]: "POST",
  [userUpdatePath]: "PUT",
  [userDeletePath]: "DELETE",
};

async function writeUser(service: UserService, request: IncomingMessage, response: ServerResponse, url: URL): Promise<void> {
  const method = mutationMethods[url.pathname];
  if (request.method !== method) {
    response.setHeader("Allow", method);
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }
  const create = url.pathname === userCreatePath;
  const id = url.searchParams.get("id")?.trim();
  if (!create && !id) {
    sendJson(response, 400, { error: "User ID is required." });
    return;
  }
  try {
    if (url.pathname === userDeletePath) {
      service.delete(id!);
      response.writeHead(204).end();
      return;
    }
    const savedId = await service.save(await readJsonBody(request), create ? undefined : id);
    sendJson(response, create ? 201 : 200, { id: savedId });
  } catch (error) {
    if (error instanceof UserServiceError || error instanceof JsonBodyError) {
      sendJson(response, error.status, { error: error.message });
      return;
    }
    sendJson(response, 500, { error: "Could not save the user change." });
  }
}

export function createUserApi(service: UserService) {
  return (request: IncomingMessage, response: ServerResponse): void | Promise<void> => {

    const url = new URL(request.url ?? "/", "http://localhost");
    if (Object.hasOwn(mutationMethods, url.pathname)) return writeUser(service, request, response, url);
    if (url.pathname !== userListPath) {
      sendJson(response, 404, { error: "Route not found." });
      return;
    }
    if (request.method !== "GET") {
      response.setHeader("Allow", "GET");
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }

    const roleParam = url.searchParams.get("role");
    const role = roleNames.find(name => name === roleParam);
    if (roleParam !== null && role === undefined) {
      sendJson(response, 400, { error: `Role must be one of ${roleNames.join(", ")}.` });
      return;
    }

    try {
      sendJson(response, 200, service.list({ ...parseListQuery(url.searchParams), role }));
    } catch (error) {
      if (error instanceof PaginationError) {
        sendJson(response, 400, { error: error.message });
        return;
      }
      sendJson(response, 500, { error: "Could not list users." });
    }
  };
}
