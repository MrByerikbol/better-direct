import SendOutlined from "@mui/icons-material/SendOutlined";
import { Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, Typography } from "@mui/material";
import { useState } from "react";
import type { FormEvent } from "react";
import { formatPrice, priceInputValue } from "../price-management/price-format";
import { QuotePricingLine } from "./QuotePricingLine";
import { QuotePricingSummary } from "./QuotePricingSummary";
import { RfqStatusChip } from "./RfqGrid";
import { centsOrNull, sellFromPricing } from "./quote-pricing";
import type { PricingFields } from "./quote-pricing";
import { RfqApiError, writeSellerQuote } from "./rfq-api";
import type { SellerQuote } from "./rfq-api";

interface CreateQuoteDialogProps {
  quote: SellerQuote;
  token: string;
  onClose: () => void;
  onSaved: (id: string, status: "Draft" | "Submitted") => void;
  onSessionExpired: () => void;
}

export function CreateQuoteDialog({ quote, token, onClose, onSaved, onSessionExpired }: CreateQuoteDialogProps) {
  const [fields, setFields] = useState<PricingFields[]>(() => quote.products.map(product => ({
    cost: priceInputValue(product.costCents),
    mode: "sell",
    value: priceInputValue(product.sellPriceCents),
  })));
  const [excludedSkus, setExcludedSkus] = useState(() => quote.exceptions.filter(item => item.excluded).map(item => item.sku));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const priced = quote.products.map((product, index) => ({
    product,
    costCents: centsOrNull(fields[index].cost),
    sellPriceCents: sellFromPricing(fields[index]),
  }));
  const complete = priced.length > 0 && priced.every(line => line.costCents !== null && line.sellPriceCents !== null);
  const canSave = priced.every((line, index) => (
    (!fields[index].cost.trim() || line.costCents !== null) && (!fields[index].value.trim() || line.sellPriceCents !== null)
  ));
  const canSubmit = complete && excludedSkus.length === quote.exceptions.length && priced.every(({ product, sellPriceCents }) =>
    product.currentCeilingPriceCents !== null && sellPriceCents !== null && sellPriceCents <= product.currentCeilingPriceCents,
  );
  let revenue = 0n;
  let cost = 0n;
  for (const line of priced) {
    const quantity = BigInt(line.product.quantity);
    revenue += BigInt(line.sellPriceCents ?? 0) * quantity;
    cost += BigInt(line.costCents ?? 0) * quantity;
  }

  function submit(event: FormEvent<HTMLElement>) {
    event.preventDefault();
    void save(true);
  }

  async function save(submitQuote: boolean) {
    if (submitting || !(submitQuote ? canSubmit : canSave)) return;
    setSubmitting(true);
    setError("");
    try {
      const result = await writeSellerQuote(token, quote, priced.map(({ product, costCents, sellPriceCents }) => ({
        productId: product.id, costCents, sellPriceCents,
      })), excludedSkus, submitQuote);
      onSaved(result.id, result.status);
    } catch (cause) {
      if (cause instanceof RfqApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof RfqApiError ? cause.message : "Could not save the quote. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open onClose={submitting ? undefined : onClose} fullWidth maxWidth="xl" scroll="paper" aria-labelledby="create-quote-title"
      slotProps={{ paper: { component: "form", onSubmit: submit } }}>
      <DialogTitle id="create-quote-title" sx={{ py: 1.25, px: { xs: 1.5, sm: 2.5 } }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", flexWrap: "wrap" }}>
          <Typography component="span" variant="h5" sx={{ fontWeight: 750 }}>Create quote</Typography>
          <RfqStatusChip status={quote.status} revision={quote.revision} />
        </Stack>
        <Typography component="span" variant="body2" color="text.secondary" sx={{ display: "block", mt: 0.75 }}>{quote.id} · {quote.contract.code} · {quote.contract.name}</Typography>
      </DialogTitle>
      <DialogContent dividers sx={{ p: { xs: 1.5, sm: 2 } }}>
        <Stack spacing={1}>
          <Typography variant="body2" color="text.secondary">
            Buyer {quote.governmentOrganization.name}{quote.governmentUser && <> ({quote.governmentUser.name})</>} · Seller {quote.sellerOrganization.name} · Requested {quote.createdDate.slice(0, 10)}
            {quote.externalReference && <> · External RFQ {quote.externalReference}</>}
          </Typography>
          <QuotePricingSummary revenue={revenue} cost={cost} complete={complete} />
          <Stack spacing={0.25}>
            <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 750 }}>Line pricing</Typography>
            <Typography variant="caption" color="text.secondary">
              Prices are per unit in USD. Suggestions use the lower of the list price and ceiling.
            </Typography>
          </Stack>
          {quote.products.map((product, index) => (
            <QuotePricingLine key={product.id} product={product} fields={fields[index]} disabled={submitting}
              onChange={next => setFields(current => current.map((value, i) => i === index ? next : value))} />
          ))}
          {!quote.products.length && <Alert severity="warning">This quote has no products to price.</Alert>}
          {quote.exceptions.length > 0 && (
            <Alert severity="warning">
              <Typography variant="body2" sx={{ fontWeight: 750 }}>Items requiring review</Typography>
              <Typography variant="body2">Confirm each exclusion before submitting. These items stay on the internal RFQ record.</Typography>
              <Stack>
                {quote.exceptions.map(item => (
                  <Stack key={item.sku}>
                    <FormControlLabel label={`Exclude ${item.sku} (qty ${item.quantity}, ${item.reason === "zero-quantity" ? "zero quantity" : "off-contract"})`}
                      control={<Checkbox size="small" disabled={submitting} checked={excludedSkus.includes(item.sku)}
                        onChange={(_, checked) => setExcludedSkus(current => checked ? [...current, item.sku] : current.filter(sku => sku !== item.sku))} />} />
                    {item.description && <Typography variant="caption" sx={{ ml: 3.5 }}>
                      {item.description} · Unit cost {formatPrice(item.costCents ?? null)} · Unit sell {formatPrice(item.sellPriceCents ?? null)}
                      {item.notes && <> · {item.notes}</>}
                    </Typography>}
                  </Stack>
                ))}
              </Stack>
            </Alert>
          )}
        </Stack>
      </DialogContent>
      {error && <Alert severity="error" sx={{ mx: 3, mt: 1.5 }}>{error}</Alert>}
      <DialogActions sx={{ px: 2, py: 1 }}>
        <Button onClick={onClose} disabled={submitting}>Cancel</Button>
        <Button onClick={() => void save(false)} disabled={!canSave || submitting}>Save draft</Button>
        <Button type="submit" variant="contained" startIcon={<SendOutlined />} disabled={!canSubmit || submitting}>
          {submitting ? "Submitting…" : "Submit quote"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
