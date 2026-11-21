import AccountBalanceOutlined from "@mui/icons-material/AccountBalanceOutlined";
import StorefrontOutlined from "@mui/icons-material/StorefrontOutlined";
import { Box, Chip, LinearProgress, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from "@mui/material";
import type { Organization } from "./organization-api";

interface OrganizationGridProps {
  items: Organization[];
  loading: boolean;
}

export function OrganizationGrid({ items, loading }: OrganizationGridProps) {
  return (
    <TableContainer aria-busy={loading}>
      <Box sx={{ height: 4 }}>{loading && <LinearProgress aria-label="Loading organizations" />}</Box>
      <Table aria-label="Organization list">
        <TableHead sx={{ bgcolor: "#edf4ef" }}>
          <TableRow>
            <TableCell sx={{ fontWeight: 750 }}>Organization</TableCell>
            <TableCell sx={{ fontWeight: 750, width: "30%" }}>Type</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map(organization => {
            const buyer = organization.type === "buyer";
            return (
              <TableRow key={organization.id} hover>
                <TableCell component="th" scope="row" sx={{ fontWeight: 650 }}>
                  <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                    <Box sx={{ display: "grid", placeItems: "center", width: 34, height: 34, bgcolor: "#e8f1ec", borderRadius: 1, color: "#245946", flexShrink: 0 }}>
                      {buyer ? <AccountBalanceOutlined fontSize="small" /> : <StorefrontOutlined fontSize="small" />}
                    </Box>
                    {organization.name}
                  </Stack>
                </TableCell>
                <TableCell>
                  <Chip size="small" label={buyer ? "Buyer" : "Seller"} variant="outlined"
                    sx={{ fontWeight: 650, color: buyer ? "#144a38" : "#455076", bgcolor: buyer ? "#edf7f0" : "#f0f2fa" }} />
                </TableCell>
              </TableRow>
            );
          })}
          {!items.length && (
            <TableRow><TableCell colSpan={2} align="center" sx={{ py: 5, color: "text.secondary" }}>
              {loading ? "Loading organizations…" : "No organizations match your search."}
            </TableCell></TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
