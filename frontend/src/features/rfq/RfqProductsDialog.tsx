import CheckCircleOutlined from "@mui/icons-material/CheckCircleOutlined";
import DoNotDisturbOutlined from "@mui/icons-material/DoNotDisturbOutlined";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, List, ListItem, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { RfqStatusChip } from "./RfqGrid";
import { decideRfq, RfqApiError } from "./rfq-api";
import type { BuyerDecision, Rfq } from "./rfq-api";

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

interface RfqProductsDialogProps {
  rfq: Rfq;
  token: string;
  onClose: () => void;
  onDecided: (status: "Won" | "Lost") => void;
  onSessionExpired: () => void;
}

export function RfqProductsDialog({ rfq, token, onClose, onDecided, onSessionExpired }: RfqProductsDialogProps) {
  const [decision, setDecision] = useState<BuyerDecision>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const canDecide = rfq.canDecide && rfq.status === "Submitted";

  async function saveDecision() {
    if (!canDecide || !decision || saving) return;
    setSaving(true);
    setError("");
    try {
      const { status } = await decideRfq(token, rfq.id, decision);
      onDecided(status);
    } catch (cause) {
      if (cause instanceof RfqApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof RfqApiError ? cause.message : "Could not record the quote decision.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="rfq-products-title">
      <DialogTitle id="rfq-products-title">Products for {rfq.id}</DialogTitle>
      <DialogContent>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 2 }}>
          <RfqStatusChip status={rfq.status} />
          <Typography variant="body2" color="text.secondary">{rfq.contract.code} · {rfq.sellerOrganization.name}</Typography>
        </Stack>
        <Divider />
        <List disablePadding>
          {rfq.products.map(product => (
            <ListItem key={product.id} divider disableGutters sx={{ gap: 2, justifyContent: "space-between" }}>
              <Stack>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>{product.description}</Typography>
                <Typography variant="caption" color="text.secondary">{product.sku} · {product.manufacturer} · {product.category}</Typography>
                <Typography variant="caption" color="text.secondary">Quantity: {product.quantity}</Typography>
              </Stack>
              {product.sellPriceCents !== null && (
                <Typography variant="body2" sx={{ whiteSpace: "nowrap" }}>{dollars.format(product.sellPriceCents / 100)} / unit</Typography>
              )}
            </ListItem>
          ))}
        </List>
        {!rfq.products.length && <Typography sx={{ mt: 2 }} color="text.secondary">This RFQ has no products.</Typography>}
        {decision && (
          <Alert severity={decision === "confirm" ? "info" : "warning"} sx={{ mt: 2 }}>
            {decision === "confirm" ? "Confirm the seller’s quote at the submitted prices?" : "Decline this seller’s quote?"} This decision is final.
          </Alert>
        )}
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap" }}>
        {canDecide && decision ? (
          <>
            <Button disabled={saving} onClick={() => { setDecision(undefined); setError(""); }}>Back</Button>
            <Button variant="contained" color={decision === "confirm" ? "success" : "error"} disabled={saving} onClick={() => void saveDecision()}>
              {saving ? "Recording…" : decision === "confirm" ? "Confirm decision" : "Decline this quote"}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onClose}>Close</Button>
            {canDecide && (
              <>
                <Button color="error" startIcon={<DoNotDisturbOutlined />} onClick={() => setDecision("decline")}>Decline quote</Button>
                <Button variant="contained" color="success" startIcon={<CheckCircleOutlined />} onClick={() => setDecision("confirm")}>Confirm quote</Button>
              </>
            )}
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
