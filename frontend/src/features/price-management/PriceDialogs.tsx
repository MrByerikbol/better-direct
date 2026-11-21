import { useState } from "react";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Typography } from "@mui/material";
import { deletePrice, PriceApiError } from "./price-api";
import type { PriceRow } from "./price-api";
import { formatPrice } from "./price-format";

export function ProductDetailsDialog({ row, onClose }: { row: PriceRow; onClose: () => void }) {
  const details = [
    ["SKU", row.sku], ["Manufacturer", row.manufacturer], ["Category", row.category],
    ["Contract", `${row.contractCode} · ${row.contractName}`],
    ["List price", formatPrice(row.listPriceCents)], ["Ceiling price", formatPrice(row.ceilingPriceCents)],
  ];
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="product-details-title">
      <DialogTitle id="product-details-title">Product details</DialogTitle>
      <DialogContent>
        <Typography sx={{ fontWeight: 650, mb: 2 }}>{row.description}</Typography>
        <Box component="dl" sx={{ m: 0, display: "grid", gridTemplateColumns: "minmax(90px, 1fr) 2fr", gap: 1.5 }}>
          {details.map(([label, value]) => (
            <Detail key={label} label={label} value={value} />
          ))}
        </Box>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <>
      <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }}>{value}</Typography>
    </>
  );
}

interface DeletePriceDialogProps {
  row: PriceRow;
  token: string;
  onClose: () => void;
  onDeleted: () => void;
  onSessionExpired: () => void;
}

export function DeletePriceDialog({ row, token, onClose, onDeleted, onSessionExpired }: DeletePriceDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    if (deleting) return;
    setDeleting(true);
    setError("");
    try {
      await deletePrice(token, row);
      onDeleted();
    } catch (cause) {
      if (cause instanceof PriceApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : "Could not delete price.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open onClose={deleting ? undefined : onClose} aria-labelledby="delete-price-title">
      <DialogTitle id="delete-price-title">Delete price</DialogTitle>
      <DialogContent>
        <DialogContentText>Remove the price entry for {row.sku} on {row.contractCode}?</DialogContentText>
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={deleting}>Cancel</Button>
        <Button color="error" variant="contained" onClick={confirm} disabled={deleting}>{deleting ? "Deleting…" : "Delete price"}</Button>
      </DialogActions>
    </Dialog>
  );
}
