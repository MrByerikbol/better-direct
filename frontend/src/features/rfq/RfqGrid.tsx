import { Button, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from "@mui/material";
import type { Rfq, RfqStatus } from "./rfq-api";

const statusColors = { Draft: "default", Submitted: "info", Won: "success", Lost: "error" } as const;

export function RfqStatusChip({ status, revision }: { status: RfqStatus; revision?: number }) {
  const chip = <Chip size="small" variant="outlined" color={statusColors[status]} label={status} />;
  if (status !== "Draft" || revision === undefined) return chip;
  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", whiteSpace: "nowrap" }}>
      {chip}
      <Typography variant="caption" color="text.secondary">Rev. {revision}</Typography>
    </Stack>
  );
}

export function RfqGrid({ items, loading, filtered, onDetails }: {
  items: Rfq[];
  loading: boolean;
  filtered: boolean;
  onDetails: (item: Rfq) => void;
}) {
  return (
    <TableContainer aria-busy={loading}>
      <Table aria-label="Agency RFQs" sx={{ minWidth: 740 }}>
        <TableHead sx={{ bgcolor: "#edf4ef", "& th": { fontWeight: 750 } }}>
          <TableRow>
            {["RFQ", "Contract", "Seller", "Requested by", "Status", "Created", "Products"].map(label => (
              <TableCell key={label}>{label}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map(item => (
            <TableRow key={item.id} hover>
              <TableCell component="th" scope="row" sx={{ fontWeight: 700 }}>{item.id}</TableCell>
              <TableCell>
                <Typography variant="body2" sx={{ fontWeight: 650 }}>{item.contract.code}</Typography>
                <Typography variant="caption" color="text.secondary">{item.contract.name}</Typography>
              </TableCell>
              <TableCell>{item.sellerOrganization.name}</TableCell>
              <TableCell>{item.governmentUser?.name ?? "—"}</TableCell>
              <TableCell><RfqStatusChip status={item.status} /></TableCell>
              <TableCell sx={{ whiteSpace: "nowrap" }}>{item.createdDate.slice(0, 10)}</TableCell>
              <TableCell>
                <Button size="small" onClick={() => onDetails(item)} aria-label={`View products for ${item.id}`} sx={{ whiteSpace: "nowrap" }}>
                  {item.products.length} {item.products.length === 1 ? "product" : "products"}
                </Button>
              </TableCell>
            </TableRow>
          ))}
          {!items.length && (
            <TableRow><TableCell colSpan={7} align="center" sx={{ py: 6, color: "text.secondary" }}>
              {loading ? "Loading RFQs…" : filtered ? "No RFQs match these filters." : "Your agency has no RFQs yet."}
            </TableCell></TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
