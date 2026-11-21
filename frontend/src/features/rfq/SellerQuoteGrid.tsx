import RequestQuoteOutlined from "@mui/icons-material/RequestQuoteOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import History from "@mui/icons-material/History";
import PersonAddOutlined from "@mui/icons-material/PersonAddOutlined";
import { Button, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from "@mui/material";
import { formatTotal } from "./quote-pricing";
import { RfqStatusChip } from "./RfqGrid";
import type { SellerQuote } from "./rfq-api";

const salesColumns = [
  ["Quote", 14], ["Buyer", 12], ["Contract", 9], ["Status", 10], ["Dates", 12],
  ["Products", 8], ["Pricing", 12], ["Manager info", 11], ["Actions", 12],
] as const;

const controlTableStyle = {
  tableLayout: "fixed",
  "& th, & td": { px: 0.75, py: 0.75, fontSize: "0.75rem", lineHeight: 1.25, overflowWrap: "anywhere" },
  "& .MuiTypography-body2, & .MuiTypography-caption": { fontSize: "0.75rem", lineHeight: 1.25 },
  "& .MuiChip-root": { maxWidth: "100%", height: "auto", minHeight: 19, fontSize: "0.69rem" },
  "& .MuiChip-label": { px: 0.625, whiteSpace: "normal" },
  "& .MuiButton-root": { minWidth: 0, maxWidth: "100%", py: 0.25, px: 0.5, fontSize: "0.7rem", lineHeight: 1.3, whiteSpace: "normal", textAlign: "left" },
  "& .MuiButton-startIcon": { ml: 0, mr: 0.45 },
  "& .MuiButton-startIcon > svg": { fontSize: 14 },
  "& tbody tr td[data-label='Status'] .MuiStack-root": { flexWrap: "wrap", gap: 0.25, "& > :not(style) ~ :not(style)": { ml: 0 } },
  "@media (max-width: 699px)": {
    display: "block",
    "& thead": { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)" },
    "& tbody": { display: "block" },
    "& tbody tr": { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", p: 1, borderBottom: "1px solid", borderColor: "divider" },
    "& tbody th, & tbody td": { display: "block", minWidth: 0, borderBottom: 0 },
    "& [data-label]::before": { content: "attr(data-label)", display: "block", color: "text.secondary", fontSize: "0.68rem", mb: 0.25 },
    "& tbody td[colspan]": { gridColumn: "1 / -1" },
  },
} as const;

function QuoteOverview({ quote }: { quote: SellerQuote }) {
  let sell = 0n, profit = 0n;
  let complete = quote.products.length > 0;
  for (const line of quote.products) {
    if (line.sellPriceCents === null || line.costCents === null) {
      complete = false;
      continue;
    }
    sell += BigInt(line.sellPriceCents) * BigInt(line.quantity);
    profit += (BigInt(line.sellPriceCents) - BigInt(line.costCents)) * BigInt(line.quantity);
  }
  const above = quote.products.some(line => line.currentCeilingPriceCents !== null && line.sellPriceCents !== null &&
    line.sellPriceCents > line.currentCeilingPriceCents);
  const unavailable = quote.products.some(line => line.currentCeilingPriceCents === null);
  return (
    <Stack spacing={0.35} sx={{ alignItems: "flex-start" }}>
      <Typography variant="body2" sx={{ fontWeight: 750 }}>{complete ? formatTotal(sell) : "Pricing incomplete"}</Typography>
      {complete && <Typography variant="caption" color={profit < 0n ? "error.main" : "text.secondary"}>{formatTotal(profit)} gross profit</Typography>}
      {above && <Chip size="small" color="error" label="Above current ceiling" />}
      {unavailable && <Chip size="small" color="warning" label="Missing current price" />}
    </Stack>
  );
}

export function SellerQuoteGrid({ items, loading, filtered, onDetails, onCreateQuote, onHistory, onAssign, assignableContractIds, sales = false }: {
  items: SellerQuote[];
  loading: boolean;
  filtered: boolean;
  onDetails: (quote: SellerQuote) => void;
  onCreateQuote?: (quote: SellerQuote) => void;
  onHistory?: (quoteId: string) => void;
  onAssign?: (quote: SellerQuote) => void;
  assignableContractIds: string[];
  sales?: boolean;
}) {
  return (
    <TableContainer aria-busy={loading}>
      <Table aria-label="Seller quotes" sx={sales ? controlTableStyle : { minWidth: 740 }}>
        <TableHead sx={{ bgcolor: "#edf4ef", "& th": { fontWeight: 750 } }}>
          <TableRow>
            {sales ? salesColumns.map(([label, width]) => <TableCell key={label} sx={{ width: `${width}%` }}>{label}</TableCell>)
              : ["Quote", "Buyer organization", "Contract", "Status", "Created", "Last updated", "Products", "Actions"].map(label => (
                <TableCell key={label}>{label}</TableCell>
              ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map(quote => (
            <TableRow key={quote.id} hover>
              <TableCell component="th" scope="row" data-label="Quote" sx={{ fontWeight: 700 }}>
                {quote.id}
                {quote.externalReference && <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>{quote.externalReference}</Typography>}
                {quote.sellerRep && <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>Rep {quote.sellerRep.name}</Typography>}
                {onAssign && !quote.sellerRep && <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>Rep unassigned</Typography>}
              </TableCell>
              <TableCell data-label="Buyer">
                <Typography variant="body2" sx={{ fontWeight: 650 }}>{quote.governmentOrganization.name}</Typography>
                <Typography variant="caption" color="text.secondary">{quote.governmentUser?.name ?? "Buyer unassigned"}</Typography>
              </TableCell>
              <TableCell data-label="Contract">{quote.contract.code}</TableCell>
              <TableCell data-label="Status"><RfqStatusChip status={quote.status} revision={quote.revision} /></TableCell>
              {sales ? (
                <TableCell data-label="Dates">
                  <Typography variant="caption" component="div">Created {quote.createdDate.slice(0, 10)}</Typography>
                  <Typography variant="caption" component="div" color="text.secondary">Updated {quote.modifiedDate.slice(0, 10)}</Typography>
                </TableCell>
              ) : (
                <>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{quote.createdDate.slice(0, 10)}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{quote.modifiedDate.slice(0, 10)}</TableCell>
                </>
              )}
              <TableCell data-label="Products">
                {quote.products.length} {quote.products.length === 1 ? "product" : "products"}
                {quote.exceptions.some(item => !item.excluded) && <Typography variant="caption" color="warning.dark" sx={{ display: "block" }}>
                  Items require review
                </Typography>}
                {sales && <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>{quote.revisionCount} saved {quote.revisionCount === 1 ? "revision" : "revisions"}</Typography>}
              </TableCell>
              {sales && <TableCell data-label="Pricing"><QuoteOverview quote={quote} /></TableCell>}
              {sales && (
                <TableCell data-label="Manager info">
                  {quote.managerNames?.length ? quote.managerNames.map(name => (
                    <Typography variant="body2" key={name}>{name}</Typography>
                  )) : <Typography variant="caption" color="text.secondary">No manager activity</Typography>}
                </TableCell>
              )}
              <TableCell data-label="Actions">
                <Stack spacing={0.5} sx={{ alignItems: "flex-start" }}>
                {quote.status === "Draft" && onCreateQuote ? (
                  <Button size="small" variant="outlined" startIcon={<RequestQuoteOutlined />} onClick={() => onCreateQuote(quote)} disabled={loading}
                    sx={{ whiteSpace: "nowrap" }}>Create quote</Button>
                ) : (
                  <Button size="small" variant="outlined" startIcon={<VisibilityOutlined />} onClick={() => onDetails(quote)}
                    sx={sales ? undefined : { whiteSpace: "nowrap" }}>View details</Button>
                )}
                  {onHistory && <Button size="small" startIcon={<History />} onClick={() => onHistory(quote.id)} sx={sales ? undefined : { whiteSpace: "nowrap" }}>
                    {sales ? "Activity & revisions" : "Revision history"}
                  </Button>}
                  {onAssign && assignableContractIds.includes(quote.contract.id) && quote.status === "Draft" && (
                    <Button size="small" startIcon={<PersonAddOutlined />} onClick={() => onAssign(quote)} disabled={loading}>
                      {quote.sellerRep ? "Change rep" : "Assign sales rep"}
                    </Button>
                  )}
                </Stack>
              </TableCell>
            </TableRow>
          ))}
          {!items.length && (
            <TableRow><TableCell colSpan={sales ? salesColumns.length : 8} align="center" sx={{ py: 6, color: "text.secondary" }}>
              {loading ? "Loading quotes…" : filtered ? "No quotes match these filters." : sales ? "Your organization has no quotes yet." : "No quotes available yet."}
            </TableCell></TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
