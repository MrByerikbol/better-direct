import type { Session } from "../../features/login/login-api";
import type { WorkspacePage } from "./WorkspaceSidebar";

const sessionKey = "procurement-workspace.session";
const pageKey = "procurement-workspace.page";

export function readSession(): Session | null {
  try {
    const session = JSON.parse(sessionStorage.getItem(sessionKey) ?? "null") as Partial<Session> | null;
    const user = session?.user;
    if (typeof session?.accessToken === "string" && session.accessToken &&
        typeof session.expiresAt === "number" && Number.isSafeInteger(session.expiresAt) &&
        session.expiresAt > Date.now() && session.expiresAt - Date.now() <= 86_400_000 &&
        typeof user?.name === "string" && Array.isArray(user.roles) &&
        user.roles.every(role => typeof role === "string") &&
        (user.organizationName === null || typeof user.organizationName === "string") &&
        [null, "buyer", "seller"].includes(user.organizationType)) {
      return { accessToken: session.accessToken, expiresAt: session.expiresAt, user };
    }
  } catch {
    // Browser storage may be unavailable or contain invalid data.
  }
  return null;
}

export function storeSession(session: Session | null): void {
  try {
    sessionStorage.removeItem(pageKey);
    if (session) sessionStorage.setItem(sessionKey, JSON.stringify(session));
    else sessionStorage.removeItem(sessionKey);
  } catch {
    // The current page continues to work using React state.
  }
}

export function readWorkspacePage(): WorkspacePage | null {
  try {
    const page = sessionStorage.getItem(pageKey);
    if (page === "organizations" || page === "users" || page === "products" || page === "prices" || page === "rfqs" ||
        page === "quotes" || page === "controll" || page === "manage-quote") return page;
  } catch {
    // Browser storage may be unavailable.
  }
  return null;
}

export function storeWorkspacePage(page: WorkspacePage): void {
  try {
    sessionStorage.setItem(pageKey, page);
  } catch {
    // The current page continues to work using React state.
  }
}
