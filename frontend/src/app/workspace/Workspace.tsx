import { lazy, Suspense, useState } from "react";
import { Box, Container, LinearProgress, Typography } from "@mui/material";
import type { Session } from "../../features/login/login-api";
import { WorkspaceNavbar } from "./WorkspaceNavbar";
import { WorkspaceSidebar } from "./WorkspaceSidebar";
import type { WorkspacePage } from "./WorkspaceSidebar";
import { readWorkspacePage, storeWorkspacePage } from "./workspace-storage";

const OrganizationList = lazy(() => import("../../features/organization/OrganizationList")
  .then(module => ({ default: module.OrganizationList })));
const UserList = lazy(() => import("../../features/users/UserList")
  .then(module => ({ default: module.UserList })));
const ProductList = lazy(() => import("../../features/products/ProductList")
  .then(module => ({ default: module.ProductList })));
const PriceManagement = lazy(() => import("../../features/price-management/PriceManagement")
  .then(module => ({ default: module.PriceManagement })));
const RfqList = lazy(() => import("../../features/rfq/RfqList")
  .then(module => ({ default: module.RfqList })));
const SellerQuoteList = lazy(() => import("../../features/rfq/SellerQuoteList")
  .then(module => ({ default: module.SellerQuoteList })));

interface WorkspaceProps {
  session: Session;
  onSignOut: () => void;
}

export function Workspace({ session, onSignOut }: WorkspaceProps) {
  const { user, accessToken } = session;
  const isSuperadmin = user.roles.includes("superadmin");
  const canManagePrices = user.organizationType === "seller"
    && user.roles.some(role => role === "sales-manager" || role === "program-manager");
  const canViewRfqs = user.organizationType === "buyer" && user.roles.includes("government");
  const canViewQuotes = user.organizationType === "seller" && user.roles.includes("sales-rep");
  const canViewControl = user.organizationType === "seller" && user.roles.includes("sales-manager");
  const canAssignQuotes = user.organizationType === "seller" && user.roles.includes("program-manager");
  const [page, setPage] = useState(readWorkspacePage);
  const ActivePage = page === "rfqs" && canViewRfqs ? RfqList
    : page === "controll" && canViewControl ? SellerQuoteList
    : page === "manage-quote" && canAssignQuotes ? SellerQuoteList
    : page === "quotes" && canViewQuotes ? SellerQuoteList
    : page === "prices" && canManagePrices ? PriceManagement
    : page === "organizations" && isSuperadmin ? OrganizationList
    : page === "products" && isSuperadmin ? ProductList
    : page === "users" && isSuperadmin ? UserList
    : null;

  return (
    <Box sx={{ minHeight: "100dvh", display: "grid", gridTemplateColumns: { md: "250px minmax(0, 1fr)" }, gridTemplateRows: { xs: "auto 1fr", md: "1fr" } }}>
      <WorkspaceSidebar isSuperadmin={isSuperadmin} canManagePrices={canManagePrices} canViewRfqs={canViewRfqs} canViewQuotes={canViewQuotes}
        canViewControl={canViewControl} canAssignQuotes={canAssignQuotes} activePage={page} onSelectPage={nextPage => {
        storeWorkspacePage(nextPage);
        setPage(nextPage);
      }} />
      <Box sx={{ minWidth: 0 }}>
        <WorkspaceNavbar title={isSuperadmin ? "System Control" : (user.organizationName ?? "Procurement Workspace")}
          userName={user.name} onSignOut={onSignOut} />
        <Container component="main" maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
          {ActivePage ? (
            <Suspense fallback={<LinearProgress aria-label="Loading page" />}>
              <ActivePage key={page} accessToken={accessToken} onSessionExpired={onSignOut}
                sales={page === "controll"} program={page === "manage-quote"} />
            </Suspense>
          ) : (
            <Typography component="h1" variant="h4" sx={{ fontWeight: 750, letterSpacing: "-0.04em" }}>
              Welcome, {user.name}
            </Typography>
          )}
        </Container>
      </Box>
    </Box>
  );
}
