import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Alert, Autocomplete, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Stack, TextField, Typography } from "@mui/material";
import { assignQuoteRep, listAssignableReps, RfqApiError } from "./rfq-api";
import type { SalesRepOption, SellerQuote } from "./rfq-api";

interface AssignQuoteDialogProps {
  quote: SellerQuote;
  token: string;
  onClose: () => void;
  onAssigned: (rep: SalesRepOption) => void;
  onSessionExpired: () => void;
}

export function AssignQuoteDialog({ quote, token, onClose, onAssigned, onSessionExpired }: AssignQuoteDialogProps) {
  const [reps, setReps] = useState<SalesRepOption[]>();
  const [rep, setRep] = useState<SalesRepOption | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    listAssignableReps(token, controller.signal).then(items => {
      if (!controller.signal.aborted) setReps(items);
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      if (cause instanceof RfqApiError && cause.status === 401) onSessionExpired();
      else setError("Could not load sales reps. Close and reopen the dialog to try again.");
    });
    return () => controller.abort();
  }, [token, onSessionExpired]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rep || saving) return;
    setSaving(true);
    setError("");
    try {
      await assignQuoteRep(token, quote, rep.id);
      onAssigned(rep);
    } catch (cause) {
      if (cause instanceof RfqApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof RfqApiError ? cause.message : "Could not assign the quote.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby="assign-quote-title">
      <DialogTitle id="assign-quote-title">{quote.sellerRep ? "Change rep" : "Assign sales rep"}</DialogTitle>
      <form onSubmit={submit}>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">{quote.id} · {quote.contract.code}</Typography>
            {quote.sellerRep && <Typography variant="body2">Currently assigned to {quote.sellerRep.name}</Typography>}
            {error && <Alert severity="error">{error}</Alert>}
            {!reps && !error && <LinearProgress aria-label="Loading sales reps" />}
            {reps?.length === 0 && <Alert severity="info">No active sales reps are available in your organization.</Alert>}
            <Autocomplete options={reps ?? []} value={rep} onChange={(_, selected) => setRep(selected)}
              getOptionLabel={option => `${option.name} · ${option.email}`} disabled={saving || !reps?.length}
              renderInput={params => <TextField {...params} label="Sales rep" required />} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!rep || saving || rep.id === quote.sellerRep?.id}>
            {saving ? "Saving…" : quote.sellerRep ? "Change rep" : "Assign"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
