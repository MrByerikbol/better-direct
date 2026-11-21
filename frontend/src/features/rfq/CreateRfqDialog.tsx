import RequestQuoteOutlined from "@mui/icons-material/RequestQuoteOutlined";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { createRfq, listRfqProducts, listRfqSellers, RfqApiError } from "./rfq-api";
import type { RfqProductOption, RfqSellerOption } from "./rfq-api";
import { isValidQuantity, RfqProductPicker } from "./RfqProductPicker";

interface CreateRfqDialogProps {
  token: string;
  onClose: () => void;
  onCreated: (id: string) => void;
  onSessionExpired: () => void;
}

export function CreateRfqDialog({ token, onClose, onCreated, onSessionExpired }: CreateRfqDialogProps) {
  const [sellers, setSellers] = useState<RfqSellerOption[]>();
  const [products, setProducts] = useState<RfqProductOption[]>();
  const [sellerId, setSellerId] = useState("");
  const [contractId, setContractId] = useState("");
  const [selection, setSelection] = useState(new Map<string, string>());
  const [sellerError, setSellerError] = useState("");
  const [productError, setProductError] = useState("");
  const [sellerAttempt, setSellerAttempt] = useState(0);
  const [productAttempt, setProductAttempt] = useState(0);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    listRfqSellers(token, controller.signal).then(data => {
      if (!controller.signal.aborted) setSellers(data);
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      if (cause instanceof RfqApiError && cause.status === 401) onSessionExpired();
      else setSellerError("Could not load sellers and contracts.");
    });
    return () => controller.abort();
  }, [token, onSessionExpired, sellerAttempt]);

  useEffect(() => {
    if (!sellerId || !contractId) return;
    const controller = new AbortController();
    listRfqProducts(token, sellerId, contractId, controller.signal).then(data => {
      if (!controller.signal.aborted) setProducts(data);
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      if (cause instanceof RfqApiError && cause.status === 401) onSessionExpired();
      else setProductError("Could not load products for this contract.");
    });
    return () => controller.abort();
  }, [token, sellerId, contractId, onSessionExpired, productAttempt]);

  function changeContract(id: string) {
    setContractId(id);
    setProducts(undefined);
    setSelection(new Map());
    setSaveError("");
    setProductError("");
  }

  function changeSelection(id: string, quantity?: string) {
    setSelection(current => {
      const next = new Map(current);
      if (quantity === undefined) next.delete(id);
      else next.set(id, quantity);
      return next;
    });
  }

  const invalidQuantity = [...selection.values()].some(value => !isValidQuantity(value));
  const canCreate = !saving && Boolean(sellerId && contractId && products && selection.size && !invalidQuantity);
  const contracts = sellers?.find(seller => seller.id === sellerId)?.contracts ?? [];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate) return;
    setSaving(true);
    setSaveError("");
    try {
      const result = await createRfq(token, sellerId, contractId,
        [...selection].map(([productId, quantity]) => ({ productId, quantity: Number(quantity) })),
      );
      onCreated(result.id);
    } catch (cause) {
      if (cause instanceof RfqApiError && cause.status === 401) onSessionExpired();
      else setSaveError(cause instanceof RfqApiError ? cause.message : "Could not create the RFQ.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="md" aria-labelledby="create-rfq-title">
      <DialogTitle id="create-rfq-title">
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <Box sx={{ display: "grid", placeItems: "center", borderRadius: 1, bgcolor: "#e5f1e9", color: "primary.main", width: 42, height: 42 }}>
            <RequestQuoteOutlined />
          </Box>
          Create new RFQ
        </Stack>
      </DialogTitle>
      <form onSubmit={submit}>
        <DialogContent dividers>
          <Stack spacing={2.5}>
            {saveError && <Alert severity="error">{saveError}</Alert>}
            {sellerError && <Alert severity="error" action={<Button onClick={() => { setSellerError(""); setSellerAttempt(value => value + 1); }}>Retry</Button>}>{sellerError}</Alert>}
            {!sellers && !sellerError && <LinearProgress aria-label="Loading sellers" />}
            {sellers?.length === 0 && <Alert severity="info">No sellers have products available to request.</Alert>}
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField select label="Seller organization" value={sellerId} disabled={!sellers?.length || saving} fullWidth
                onChange={event => { setSellerId(event.target.value); changeContract(""); }}>
                <MenuItem value="" disabled>Choose a seller</MenuItem>
                {sellers?.map(seller => <MenuItem key={seller.id} value={seller.id}>{seller.name}</MenuItem>)}
              </TextField>
              <TextField select label="Contract" value={contractId} onChange={event => changeContract(event.target.value)} disabled={!sellerId || saving} fullWidth>
                <MenuItem value="" disabled>Choose a contract</MenuItem>
                {contracts.map(contract => <MenuItem key={contract.id} value={contract.id}>{contract.code} · {contract.name}</MenuItem>)}
              </TextField>
            </Stack>
            <Stack spacing={1}>
              <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 750 }}>Products and quantities</Typography>
              {!contractId && <Typography variant="body2" color="text.secondary">Choose a seller and contract to see eligible products.</Typography>}
              {contractId && !products && !productError && <LinearProgress aria-label="Loading products" />}
              {productError && <Alert severity="error" action={<Button onClick={() => { setProductError(""); setProductAttempt(value => value + 1); }}>Retry</Button>}>{productError}</Alert>}
              {products && <RfqProductPicker key={contractId} products={products} selection={selection} onChange={changeSelection} disabled={saving} />}
              {invalidQuantity && <Typography variant="body2" color="error">Enter a positive whole-number quantity for each selected product.</Typography>}
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button variant="contained" type="submit" disabled={!canCreate}>{saving ? "Creating…" : "Create RFQ"}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
