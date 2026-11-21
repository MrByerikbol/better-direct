import BusinessOutlined from "@mui/icons-material/BusinessOutlined";
import CalendarMonthOutlined from "@mui/icons-material/CalendarMonthOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import { Alert, Box, Chip, Button, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, Table, TableBody, TableCell, TableContainer, TableFooter, TableHead, TableRow, Typography } from "@mui/material";
import { formatPrice } from "../price-management/price-format";
import { formatRate, formatTotal } from "./quote-pricing";
import { RfqStatusChip } from "./RfqGrid";
import type { SellerQuote } from "./rfq-api";

function sumPrice(products: SellerQuote["products"], key: "costCents" | "ceilingPriceCents" | "sellPriceCents" | "listPriceCents"): bigint | null {
  if (!products.length) return null;
  let total = 0n;
  for (const product of products) {
    const price = product[key];
    if (price === null) return null;
    total += BigInt(price) * BigInt(product.quantity);
  }
  return total;
}

const totalLabel = (value: bigint | null) => value === null ? "—" : formatTotal(value);

export function SellerQuoteDetails({ quote, onClose }: { quote: SellerQuote; onClose: () => void }) {
  const cost = sumPrice(quote.products, "costCents");
  const ceiling = sumPrice(quote.products, "ceilingPriceCents");
  const sell = sumPrice(quote.products, "sellPriceCents");
  const list = sumPrice(quote.products, "listPriceCents");
  const profit = sell === null || cost === null ? null : sell - cost;
  const metrics = [
    { label: "Gross profit", value: totalLabel(profit), negative: profit !== null && profit < 0n },
    { label: "Margin", value: formatRate(profit, sell), negative: profit !== null && profit < 0n },
    { label: "Markup", value: formatRate(profit, cost), negative: profit !== null && profit < 0n },
    { label: "Below RFQ ceiling", value: formatRate(ceiling === null || sell === null ? null : ceiling - sell, ceiling), negative: ceiling !== null && sell !== null && sell > ceiling },
    { label: "Below list price", value: formatRate(list === null || sell === null ? null : list - sell, list), negative: list !== null && sell !== null && sell > list },
  ];

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="lg" aria-labelledby="seller-quote-details-title">
      <DialogTitle id="seller-quote-details-title" sx={{ bgcolor: "#eaf4ee", mb: 2 }}>
        <Stack direction="row" useFlexGap sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
          <Typography component="span" variant="h5" sx={{ fontWeight: 750 }}>Quote {quote.id}</Typography>
          <RfqStatusChip status={quote.status} />
        </Stack>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Box component="section" aria-label="Contract and RFQ" sx={{
            display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(auto-fit, minmax(240px, 1fr))" },
          }}>
            <Paper variant="outlined" sx={{ p: 2, bgcolor: "#edf4ff", borderColor: "#c6d9f6" }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center", color: "#244e88" }}>
                <DescriptionOutlined fontSize="small" aria-hidden="true" />
                <Typography variant="body2" sx={{ fontWeight: 700 }}>Contract</Typography>
                <Chip label={quote.contract.code} size="small" sx={{ bgcolor: "#d8e7fc", color: "#244e88", fontWeight: 750 }} />
              </Stack>
              <Typography sx={{ mt: 0.75, fontWeight: 650, overflowWrap: "anywhere" }}>{quote.contract.name}</Typography>
            </Paper>
            {quote.externalReference && (
              <Paper variant="outlined" sx={{ p: 2, bgcolor: "#fff3df", borderColor: "#efd3a4" }}>
                <Typography variant="body2" sx={{ color: "#784c12", fontWeight: 700 }}>External RFQ</Typography>
                <Typography sx={{ mt: 0.75, fontWeight: 650, overflowWrap: "anywhere" }}>{quote.externalReference}</Typography>
              </Paper>
            )}
          </Box>
          <Paper component="section" variant="outlined" aria-labelledby="quote-people-heading" sx={{ p: 2, bgcolor: "#faf6ff", borderColor: "#e2d4f2" }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", color: "#65418c", mb: 1.5 }}>
              <BusinessOutlined fontSize="small" aria-hidden="true" />
              <Typography id="quote-people-heading" component="h3" variant="subtitle2">People and organizations</Typography>
            </Stack>
            <Box component="dl" sx={{
              m: 0, display: "grid", gap: 1, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
            }}>
              {[
                { label: "Buyer organization", value: quote.governmentOrganization.name, detail: quote.governmentUser?.name },
                { label: "Seller", value: quote.sellerOrganization.name },
                { label: "Created by", value: quote.createdBy.name },
                { label: "Assigned sales rep", value: quote.sellerRep?.name ?? "Unassigned" },
              ].map(({ label, value, detail }) => (
                <Box key={label} sx={{ p: 1.25, bgcolor: "background.paper", borderRadius: 1, overflowWrap: "anywhere" }}>
                  <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
                  <Typography component="dd" sx={{ m: 0, fontWeight: 650 }}>
                    {value}
                    {detail && <Typography component="span" variant="body2" color="text.secondary" sx={{ display: "block" }}>{detail}</Typography>}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Paper>
          <Paper component="section" variant="outlined" aria-labelledby="quote-timeline-heading" sx={{ p: 2, bgcolor: "#eef8f6", borderColor: "#c3e2da" }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", color: "#216457", mb: 1.5 }}>
              <CalendarMonthOutlined fontSize="small" aria-hidden="true" />
              <Typography id="quote-timeline-heading" component="h3" variant="subtitle2">Timeline</Typography>
            </Stack>
            <Box component="dl" sx={{ m: 0, display: "grid", gap: 1, gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" } }}>
              {[
                { label: "Created", date: quote.createdDate },
                { label: "Submitted", date: quote.submittedDate },
                { label: "Closed", date: quote.closedDate },
              ].map(({ label, date }) => (
                <Box key={label} sx={{ p: 1.25, bgcolor: "background.paper", borderRadius: 1 }}>
                  <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
                  <Typography component="dd" sx={{ m: 0, fontWeight: 650, fontVariantNumeric: "tabular-nums" }}>
                    {date ? <time dateTime={date}>{date.slice(0, 10)}</time> : "Pending"}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Paper>
          {quote.importedFromExport && (
            <Alert severity="info" role="note">
              <Typography component="span" variant="body2" sx={{ display: "block", fontWeight: 700 }}>Imported quote</Typography>
              List and ceiling prices are based on the contract catalog.
            </Alert>
          )}
          <Box component="section" aria-label="Quote calculations" sx={{
            display: "grid", gap: 1, gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(5, minmax(0, 1fr))" },
          }}>
            {metrics.map(({ label, value, negative }) => (
              <Paper key={label} variant="outlined" sx={{ px: 1.5, py: 1, bgcolor: "#f2f8f4" }}>
                <Typography variant="caption" color="text.secondary">{label}</Typography>
                <Typography sx={{ fontWeight: 750, color: negative ? "error.main" : "primary.main" }}>{value}</Typography>
              </Paper>
            ))}
          </Box>
          <TableContainer component={Paper} variant="outlined">
            <Table size="small" aria-label="Quote line details" sx={{ minWidth: 790 }}>
              <TableHead>
                <TableRow>
                  {["Product", "Qty", "Unit cost", "Cost set by", "List price", "Ceiling", "Unit sell price", "Added"].map(label => (
                    <TableCell key={label}>{label}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {quote.products.map(product => (
                  <TableRow key={product.id}>
                    <TableCell component="th" scope="row">
                      <Typography variant="body2" sx={{ fontWeight: 650 }}>{product.description}</Typography>
                      <Typography variant="caption" color="text.secondary">{product.sku} · {product.manufacturer} · {product.category}</Typography>
                      {product.notes && <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>{product.notes}</Typography>}
                    </TableCell>
                    <TableCell>{product.quantity}</TableCell>
                    <TableCell>{formatPrice(product.costCents)}</TableCell>
                    <TableCell>{product.costSetter?.name ?? "—"}</TableCell>
                    <TableCell>{formatPrice(product.listPriceCents)}</TableCell>
                    <TableCell>{formatPrice(product.ceilingPriceCents)}</TableCell>
                    <TableCell>{formatPrice(product.sellPriceCents)}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>{product.createdDate.slice(0, 10)}</TableCell>
                  </TableRow>
                ))}
                {!quote.products.length && <TableRow><TableCell colSpan={8} align="center">This quote has no products.</TableCell></TableRow>}
              </TableBody>
              {quote.products.length > 0 && (
                <TableFooter sx={{ bgcolor: "#edf4ef", "& .MuiTableCell-root": { color: "text.primary", fontWeight: 750 } }}>
                  <TableRow>
                    <TableCell component="th" scope="row" colSpan={2}>Totals (unit price × quantity)</TableCell>
                    <TableCell>{totalLabel(cost)}</TableCell>
                    <TableCell />
                    <TableCell>{totalLabel(list)}</TableCell>
                    <TableCell>{totalLabel(ceiling)}</TableCell>
                    <TableCell>{totalLabel(sell)}</TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              )}
            </Table>
          </TableContainer>
          {quote.exceptions.length > 0 && (
            <Typography variant="body2" color="text.secondary">
              Flagged items · {quote.exceptions.map(item => `${item.sku} (qty ${item.quantity}, ${item.reason === "zero-quantity" ? "zero quantity" : "off-contract"}, ${item.excluded ? "excluded" : "pending review"})`).join(", ")}
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}
