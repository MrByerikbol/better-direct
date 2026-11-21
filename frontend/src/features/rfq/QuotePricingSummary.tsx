import { Box, Paper, Typography } from "@mui/material";
import { formatRate, formatTotal } from "./quote-pricing";

export function QuotePricingSummary({ revenue, cost, complete }: { revenue: bigint; cost: bigint; complete: boolean }) {
  const profit = revenue - cost;
  const fields = [
    { label: "Quote total", value: formatTotal(revenue), color: "text.primary" },
    { label: "Total cost", value: formatTotal(cost), color: "text.primary" },
    { label: "Gross profit", value: formatTotal(profit), color: profit < 0n ? "error.main" : "primary.main" },
    { label: "Overall margin", value: formatRate(profit, revenue), color: profit < 0n ? "error.main" : "primary.main" },
  ];
  return (
    <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" } }}>
      {fields.map(({ label, value, color }) => (
        <Paper key={label} variant="outlined" sx={{ px: 1.25, py: 0.5, bgcolor: "#f2f8f4" }}>
          <Typography variant="caption" color="text.secondary">{label}</Typography>
          <Typography variant="body2" sx={{ color, fontWeight: 750, overflowWrap: "anywhere" }}>{complete ? value : "—"}</Typography>
        </Paper>
      ))}
    </Box>
  );
}
