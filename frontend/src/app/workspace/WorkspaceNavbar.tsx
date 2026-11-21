import { useState } from "react";
import KeyboardArrowDown from "@mui/icons-material/KeyboardArrowDown";
import Logout from "@mui/icons-material/Logout";
import { Avatar, Button, ListItemIcon, Menu, MenuItem, Stack, Typography } from "@mui/material";

interface WorkspaceNavbarProps {
  title: string;
  userName: string;
  onSignOut: () => void;
}

export function WorkspaceNavbar({ title, userName, onSignOut }: WorkspaceNavbarProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const initials = userName.trim().split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join("").toUpperCase();

  return (
    <Stack component="header" direction="row" spacing={2} sx={{
      minHeight: 72, px: { xs: 2, md: 4 }, alignItems: "center", justifyContent: "space-between",
      bgcolor: "background.paper", borderBottom: 1, borderColor: "divider",
    }}>
      <Typography variant="h6" component="p" sx={{ fontWeight: 750, letterSpacing: "-0.025em" }}>{title}</Typography>
      <Button id="workspace-account" aria-haspopup="menu" aria-controls={anchor ? "workspace-account-menu" : undefined}
        aria-expanded={Boolean(anchor)} onClick={event => setAnchor(event.currentTarget)}
        endIcon={<KeyboardArrowDown />} sx={{ color: "text.primary", textAlign: "left" }}>
        <Avatar aria-hidden="true" sx={{ width: 34, height: 34, mr: 1, bgcolor: "#dceee3", color: "#174c3c", fontSize: "0.8rem", fontWeight: 750 }}>
          {initials}
        </Avatar>
        {userName}
      </Button>
      <Menu id="workspace-account-menu" anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}
        slotProps={{ list: { "aria-labelledby": "workspace-account" } }}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}>
        <MenuItem onClick={onSignOut}><ListItemIcon><Logout fontSize="small" /></ListItemIcon>Sign out</MenuItem>
      </Menu>
    </Stack>
  );
}
