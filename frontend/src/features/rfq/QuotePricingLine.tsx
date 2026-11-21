import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import { Box, IconButton, InputAdornment, MenuItem, Paper, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { formatPrice, priceInputValue } from "../price-management/price-format";
import { centsOrNull, comparison, formatRate, formatTotal, sellFromPricing, suggestedPrice } from "./quote-pricing";
import type { PricingFields, PricingMode, QuoteProduct } from "./quote-pricing";

interface QuotePricingLineProps {
  product: QuoteProduct;
  fields: PricingFields;
  onChange: (fields: PricingFields) => void;
  disabled: boolean;
}

export function QuotePricingLine({ product, fields, onChange, disabled }: QuotePricingLineProps) {
  const cost = centsOrNull(fields.cost);
  const sell = sellFromPricing(fields);
  const ceiling = product.currentCeilingPriceCents;
  const suggestion = suggestedPrice(product);
  const profit = cost !== null && sell !== null ? sell - cost : null;
  const aboveCeiling = sell !== null && ceiling !== null && sell > ceiling;
  const costAtOrAboveCeiling = cost !== null && ceiling !== null && cost >= ceiling;
  const currentList = product.currentListPriceCents;
  const changed = ceiling !== product.ceilingPriceCents || currentList !== product.listPriceCents;
  const currencyInput = (label: string) => ({
    htmlInput: { inputMode: "decimal" as const, "aria-label": `${label} for ${product.sku}` },
    input: { startAdornment: <InputAdornment position="start">$</InputAdornment> },
  });

  const rateColor = profit !== null && profit < 0 ? "error.main" : "primary.main";
  const inputStyle = { "& .MuiInputBase-input": { py: 0.75 }, "& .MuiFormHelperText-root": { mx: 0, lineHeight: 1.2 } };

  const pricingLabel = fields.mode === "sell" ? "Unit sell price" : fields.mode === "margin" ? "Target margin" : "Target markup";
  const invalid = Boolean(fields.value.trim()) && sell === null;
  const warning = ceiling === null ? "This product is no longer available under the contract."
    : costAtOrAboveCeiling ? (cost === ceiling ? "Cost equals the ceiling. The best compliant price breaks even." : "Cost is above the ceiling. Any compliant price will sell at a loss.")
    : profit !== null && profit < 0 ? "Sell price is below unit cost." : "";

  return (
    <Paper variant="outlined" component="section" sx={{
      px: 1.25, py: 0.875, display: "grid", columnGap: 1, rowGap: 0.75, alignItems: "start",
      gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "minmax(0, 1fr) repeat(2, minmax(105px, 0.55fr))", lg: "minmax(210px, 1.5fr) repeat(2, minmax(115px, 0.65fr)) minmax(230px, 1fr)" },
    }}>
      <Box sx={{ minWidth: 0, gridColumn: { xs: "1 / -1", md: "auto" } }}>
        <Typography component="h3" variant="body2" sx={{ fontWeight: 750, lineHeight: 1.25 }}>{product.description}</Typography>
        <Typography component="div" variant="caption" color="text.secondary">
          {product.sku} · {product.manufacturer} · {product.category} · Qty {product.quantity.toLocaleString("en-US")}
        </Typography>
        {product.notes && <Typography component="div" variant="caption" color="text.secondary">{product.notes}</Typography>}
        <Typography component="div" variant="caption" color="text.secondary">
          List <strong>{formatPrice(currentList)}</strong> · Ceiling <strong>{formatPrice(ceiling)}</strong>
        </Typography>
        <Typography component="div" variant="caption" color={aboveCeiling ? "error.main" : "primary.main"}>
          Ceiling <strong>{comparison(sell, ceiling)}</strong> · List <strong>{comparison(sell, currentList)}</strong>
        </Typography>
        {changed && (
          <Typography component="div" variant="caption" color="text.secondary">
            At RFQ creation: list {formatPrice(product.listPriceCents)} · ceiling {formatPrice(product.ceilingPriceCents)}
          </Typography>
        )}
      </Box>
      <TextField size="small" label="Unit cost" value={fields.cost} disabled={disabled} sx={inputStyle}
        error={Boolean(fields.cost) && cost === null} helperText={fields.cost && cost === null ? "Enter a valid USD amount." : undefined}
        onChange={event => onChange({ ...fields, cost: event.target.value })}
        slotProps={{ ...currencyInput("Unit cost"), inputLabel: { shrink: true } }} />
      <Stack spacing={0.75}>
        <TextField select size="small" label="Price by" value={fields.mode} disabled={disabled} sx={inputStyle}
          onChange={event => {
            const mode = event.target.value as PricingMode;
            const divisor = mode === "margin" ? sell : cost;
            const value = mode === "sell" ? priceInputValue(sell) :
              profit !== null && divisor ? String(Number((100 * profit / divisor).toFixed(4))) : "";
            onChange({ ...fields, mode, value });
          }}>
          <MenuItem value="sell">Sell price</MenuItem><MenuItem value="margin">Margin</MenuItem><MenuItem value="markup">Markup</MenuItem>
        </TextField>
        <TextField size="small" label={pricingLabel} value={fields.value} disabled={disabled} sx={inputStyle}
          error={aboveCeiling || invalid}
          helperText={aboveCeiling ? `Maximum ${formatPrice(ceiling)}`
            : invalid ? fields.mode === "sell" ? "Enter a valid USD amount."
              : cost === null || cost === 0 ? "Enter a positive unit cost for percentage pricing."
              : fields.mode === "margin" ? "Enter a valid margin below 100%." : "Enter a valid markup of at least −100%."
            : sell !== null && fields.mode === "sell" ? `Total ${formatTotal(BigInt(sell) * BigInt(product.quantity))}` : undefined}
          onChange={event => onChange({ ...fields, value: event.target.value })}
          slotProps={fields.mode === "sell" ? { ...currencyInput(pricingLabel), inputLabel: { shrink: true } } : {
            htmlInput: { inputMode: "decimal", "aria-label": `${pricingLabel} for ${product.sku}` },
            input: { endAdornment: <InputAdornment position="end">%</InputAdornment> },
            inputLabel: { shrink: true },
          }} />
      </Stack>
      <Box sx={{
        gridColumn: { xs: "1 / -1", lg: "auto" }, display: "grid", gridTemplateColumns: "auto auto 1fr",
        alignItems: "center", columnGap: 1.25, px: 1, py: 0.5, borderRadius: 1, bgcolor: "#edf5f0",
      }}>
        <Box>
          <Typography component="div" variant="caption">Margin</Typography>
          <Typography variant="body2" sx={{ fontWeight: 750, color: rateColor }}>{formatRate(profit, sell)}</Typography>
        </Box>
        <Box>
          <Typography component="div" variant="caption">Markup</Typography>
          <Typography variant="body2" sx={{ fontWeight: 750, color: rateColor }}>{formatRate(profit, cost)}</Typography>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 0.25 }}>
          <Box>
            <Typography component="div" variant="caption">Suggested</Typography>
            <Typography variant="body2" sx={{ fontWeight: 750 }}>{formatPrice(suggestion)}</Typography>
          </Box>
          <Tooltip title="Use suggestion">
            <span>
              <IconButton size="small" color="primary" aria-label="Use suggestion" disabled={disabled || suggestion === null}
                onClick={() => onChange({ ...fields, mode: "sell", value: priceInputValue(suggestion) })}><AutoAwesomeOutlined fontSize="small" /></IconButton>
            </span>
          </Tooltip>
        </Box>
        {fields.mode !== "sell" && (
          <Typography variant="caption" sx={{ gridColumn: "1 / -1", color: aboveCeiling ? "error.main" : "text.secondary" }}>
            Unit sell price <strong>{formatPrice(sell)}</strong>
            {sell !== null && <> · Total {formatTotal(BigInt(sell) * BigInt(product.quantity))}</>}
          </Typography>
        )}
      </Box>
      {warning && (
        <Typography role="alert" variant="caption" color={ceiling === null ? "error.main" : "warning.dark"} sx={{ gridColumn: "1 / -1" }}>
          {warning}
        </Typography>
      )}
    </Paper>
  );
}
