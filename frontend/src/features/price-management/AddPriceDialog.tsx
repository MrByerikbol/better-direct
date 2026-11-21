import { useState } from "react";
import type { FormEvent } from "react";
import { Alert, Autocomplete, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from "@mui/material";
import { PriceApiError, savePrice } from "./price-api";
import type { PriceOptions } from "./price-api";
import { readPrices } from "./price-format";

interface AddPriceDialogProps {
  token: string;
  options: PriceOptions;
  onClose: () => void;
  onSaved: () => void;
  onSessionExpired: () => void;
}

export function AddPriceDialog({ token, options, onClose, onSaved, onSessionExpired }: AddPriceDialogProps) {
  const [contractId, setContractId] = useState("");
  const [productId, setProductId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !contractId || !productId) return;
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      await savePrice(token, {
        contractId, productId,
        ...readPrices(String(form.get("ceiling")), String(form.get("list"))),
      }, true);
      onSaved();
    } catch (cause) {
      if (cause instanceof PriceApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : "Could not add price.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="add-price-title">
      <DialogTitle id="add-price-title">Add price</DialogTitle>
      <form onSubmit={submit}>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <Autocomplete options={options.contracts} getOptionLabel={contract => `${contract.code} · ${contract.name}`}
              onChange={(_, contract) => setContractId(contract?.id ?? "")} disabled={saving}
              renderInput={params => <TextField {...params} label="Contract" required />} />
            <Autocomplete options={options.products} getOptionLabel={product => `${product.sku} · ${product.description}`}
              onChange={(_, product) => setProductId(product?.id ?? "")} disabled={saving}
              renderInput={params => <TextField {...params} label="Product or SKU" required />} />
            <TextField label="Ceiling price (USD)" name="ceiling" required slotProps={{ htmlInput: { inputMode: "decimal" } }} />
            <TextField label="List price (USD)" name="list" helperText="Optional" slotProps={{ htmlInput: { inputMode: "decimal" } }} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={saving || !contractId || !productId}>{saving ? "Adding…" : "Add price"}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
