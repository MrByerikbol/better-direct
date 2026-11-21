import { Box, Paper, Stack, Typography } from "@mui/material";
import { formatTotal } from "./quote-pricing";
import type { SalesQuoteSummary } from "./rfq-api";

export function SalesQuoteStatistics({ summary }: { summary: SalesQuoteSummary }) {
  const cards = [
    { label: "Draft", value: summary.counts.Draft, color: "#674b14", background: "#fff5dc" },
    { label: "Submitted", value: summary.counts.Submitted, color: "#17517c", background: "#eaf4ff" },
    { label: "Won", value: summary.counts.Won, color: "#21533d", background: "#e6f5eb" },
    { label: "Lost", value: summary.counts.Lost, color: "#8a312a", background: "#fcefed" },
    { label: "Quoted total", value: formatTotal(BigInt(summary.sellCents)), color: "#17517c", background: "#eaf4ff" },
    { label: "Total cost", value: formatTotal(BigInt(summary.costCents)), color: "#534476", background: "#f1ecfa" },
    { label: "Gross profit", value: formatTotal(BigInt(summary.profitCents)), color: "#21533d", background: "#e6f5eb" },
    { label: "Above current ceiling", value: summary.aboveCeiling, color: "#8a312a", background: "#fcefed" },
  ];
  return (
    <Stack component="section" aria-label="Quote statistics" spacing={1}>
      <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" } }}>
        {cards.map(({ label, value, color, background }) => (
          <Paper key={label} variant="outlined" sx={{ px: 2, py: 1.25, bgcolor: background, color }}>
            <Typography variant="body2">{label}</Typography>
            <Typography variant="h6" sx={{ fontWeight: 750, overflowWrap: "anywhere" }}>{value}</Typography>
          </Paper>
        ))}
      </Box>
      <Typography variant="caption" color="text.secondary">
        Totals cover {summary.pricedQuotes} fully priced quotes across all matching pages.
        {summary.unavailable > 0 && <> {summary.unavailable} quotes include products with no current contract price.</>}
      </Typography>
    </Stack>
  );
}
