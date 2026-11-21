import { useState } from "react";
import AdminPanelSettingsOutlined from "@mui/icons-material/AdminPanelSettingsOutlined";
import BusinessOutlined from "@mui/icons-material/BusinessOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import Inventory2Outlined from "@mui/icons-material/Inventory2Outlined";
import PeopleOutlined from "@mui/icons-material/PeopleOutlined";
import RequestQuoteOutlined from "@mui/icons-material/RequestQuoteOutlined";
import AssignmentIndOutlined from "@mui/icons-material/AssignmentIndOutlined";
import SpaceDashboardOutlined from "@mui/icons-material/SpaceDashboardOutlined";
import SellOutlined from "@mui/icons-material/SellOutlined";
import SwapHoriz from "@mui/icons-material/SwapHoriz";
import { Box, Collapse, List, ListItemButton, ListItemIcon, ListItemText, Stack, Typography } from "@mui/material";

const administrationPages = [
  { id: "organizations", label: "Organization list", Icon: BusinessOutlined },
  { id: "users", label: "Users", Icon: PeopleOutlined },
  { id: "products", label: "Products", Icon: Inventory2Outlined },
] as const;

export type WorkspacePage = (typeof administrationPages)[number]["id"] | "prices" | "rfqs" | "quotes" | "controll" | "manage-quote";

interface WorkspaceSidebarProps {
  isSuperadmin: boolean;
  canManagePrices: boolean;
  canViewRfqs: boolean;
  canViewQuotes: boolean;
  canViewControl: boolean;
  canAssignQuotes: boolean;
  activePage: WorkspacePage | null;
  onSelectPage: (page: WorkspacePage) => void;
}

export function WorkspaceSidebar({ isSuperadmin, canManagePrices, canViewRfqs, canViewQuotes, canViewControl, canAssignQuotes, activePage, onSelectPage }: WorkspaceSidebarProps) {
  const [expanded, setExpanded] = useState(true);
  const businessPages = [
    { id: "rfqs", allowed: canViewRfqs, label: "RFQ list", Icon: DescriptionOutlined },
    { id: "prices", allowed: canManagePrices, label: "Price management", Icon: SellOutlined },
    { id: "quotes", allowed: canViewQuotes, label: "Quotes", Icon: RequestQuoteOutlined },
    { id: "manage-quote", allowed: canAssignQuotes, label: "Manage quote", Icon: AssignmentIndOutlined },
    { id: "controll", allowed: canViewControl, label: "Controll", Icon: SpaceDashboardOutlined },
  ] as const;

  return (
    <Box component="aside" sx={{ bgcolor: "#102e25", color: "#f3fbf5", p: 2, minWidth: 0 }}>
      <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", px: 1, py: 1, mb: 3 }}>
        <Box sx={{ display: "grid", placeItems: "center", width: 38, height: 38, borderRadius: 1, bgcolor: "#d3f594", color: "#102e25", flexShrink: 0 }}>
          <SwapHoriz />
        </Box>
        <Typography sx={{ fontWeight: 750, lineHeight: 1.15 }}>Procurement Workspace</Typography>
      </Stack>
      {businessPages.some(page => page.allowed) && (
        <Box component="nav" aria-label={canViewRfqs ? "Buyer navigation" : "Seller navigation"}>
          <List disablePadding>
            {businessPages.filter(page => page.allowed).map(({ id, label, Icon }) => (
              <ListItemButton key={id} component="button" type="button" selected={activePage === id}
                aria-current={activePage === id ? "page" : undefined}
                onClick={() => onSelectPage(id)}
                sx={{ width: "100%", color: "#d9e9df",
                  "&:hover, &.Mui-focusVisible, &.Mui-selected, &.Mui-selected:hover": {
                    bgcolor: "rgba(255, 255, 255, 0.10)", color: "#fff",
                  },
                }}>
                <ListItemIcon sx={{ minWidth: 33, color: "inherit" }}>
                  <Icon fontSize="small" />
                </ListItemIcon>
                <ListItemText primary={label} />
              </ListItemButton>
            ))}
          </List>
        </Box>
      )}
      {isSuperadmin && (
        <Box component="nav" aria-label="Workspace navigation">
          <List disablePadding>
            <ListItemButton component="button" type="button" aria-expanded={expanded} aria-controls="administration-menu"
              onClick={() => setExpanded(!expanded)} sx={{ width: "100%", borderRadius: 1, color: "inherit" }}>
              <ListItemIcon sx={{ minWidth: 33, color: "#b8d6c7" }}><AdminPanelSettingsOutlined fontSize="small" /></ListItemIcon>
              <ListItemText primary="Administration" />
              {expanded ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
            </ListItemButton>
            <Collapse in={expanded} id="administration-menu">
              {administrationPages.map(({ id, label, Icon }) => (
                <ListItemButton key={id} component="button" type="button" selected={activePage === id}
                  aria-current={activePage === id ? "page" : undefined} onClick={() => onSelectPage(id)}
                  sx={{
                    width: "calc(100% - 12px)",
                    ml: 1.5,
                    mt: 0.5,
                    borderRadius: 0,
                    color: "#d9e9df",
                    transition: theme => theme.transitions.create(["background-color", "color"], {
                      duration: theme.transitions.duration.shortest,
                    }),
                    "&:hover, &.Mui-focusVisible, &.Mui-selected, &.Mui-selected:hover, &.Mui-selected.Mui-focusVisible": {
                      bgcolor: "rgba(255, 255, 255, 0.10)",
                      color: "#fff",
                    },
                  }}>
                  <ListItemIcon sx={{ minWidth: 33, color: "inherit" }}><Icon fontSize="small" /></ListItemIcon>
                  <ListItemText primary={label} />
                </ListItemButton>
              ))}
            </Collapse>
          </List>
        </Box>
      )}
    </Box>
  );
}
